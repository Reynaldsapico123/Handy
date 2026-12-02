create table if not exists public.handy_gumroad_subscriptions (
  product_id text not null,
  subscription_id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  status text not null check (
    status in (
      'alive',
      'payment_method_update_required',
      'pending_cancellation',
      'pending_failure',
      'failed_payment',
      'fixed_subscription_period_ended',
      'cancelled',
      'inactive'
    )
  ),
  recurrence text not null check (
    recurrence in ('monthly', 'quarterly', 'biannually', 'yearly', 'every_two_years')
  ),
  cancelled_at timestamptz,
  ended_at timestamptz,
  failed_at timestamptz,
  free_trial_ends_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (product_id, subscription_id)
);

create index if not exists handy_gumroad_subscriptions_user_product_idx
  on public.handy_gumroad_subscriptions (user_id, product_id);

alter table public.handy_gumroad_subscriptions enable row level security;
revoke all privileges on table public.handy_gumroad_subscriptions
  from public, anon, authenticated;

create or replace function public.sync_handy_gumroad_subscription_snapshot(
  p_user_id uuid,
  p_email text,
  p_product_id text,
  p_subscriptions jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_auth_email text;
  v_subscription jsonb;
  v_subscription_id text;
  v_status text;
  v_recurrence text;
  v_cancelled_at timestamptz;
  v_ended_at timestamptz;
  v_failed_at timestamptz;
  v_free_trial_ends_at timestamptz;
  v_existing_user_id uuid;
  v_gumroad_active boolean;
  v_lemonsqueezy_active boolean;
  v_manual_premium boolean;
  v_premium_tier text;
  v_profile_is_premium boolean;
  v_profile_tier text;
begin
  if p_user_id is null
    or p_email is null
    or p_email !~* '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
    or p_product_id is null
    or length(p_product_id) > 128
    or p_subscriptions is null
  then
    raise exception 'Invalid Gumroad subscription snapshot';
  end if;

  if jsonb_typeof(p_subscriptions) <> 'array' then
    raise exception 'Gumroad subscription snapshot must be an array';
  end if;
  if jsonb_array_length(p_subscriptions) > 100 then
    raise exception 'Gumroad subscription snapshot is too large';
  end if;

  select lower(email)
    into v_auth_email
    from auth.users
    where id = p_user_id
      and email_confirmed_at is not null;

  if not found or v_auth_email is distinct from lower(trim(p_email)) then
    raise exception 'Gumroad billing email does not match the verified Handy account';
  end if;

  for v_subscription in
    select value
      from jsonb_array_elements(p_subscriptions) as subscriptions(value)
  loop
    if jsonb_typeof(v_subscription) <> 'object' then
      raise exception 'Invalid Gumroad subscription record';
    end if;

    v_subscription_id := v_subscription->>'id';
    v_status := v_subscription->>'status';
    v_recurrence := v_subscription->>'recurrence';
    v_cancelled_at := nullif(v_subscription->>'cancelled_at', '')::timestamptz;
    v_ended_at := nullif(v_subscription->>'ended_at', '')::timestamptz;
    v_failed_at := nullif(v_subscription->>'failed_at', '')::timestamptz;
    v_free_trial_ends_at := nullif(v_subscription->>'free_trial_ends_at', '')::timestamptz;

    if v_subscription_id is null
      or length(v_subscription_id) > 255
      or v_status not in (
        'alive',
        'payment_method_update_required',
        'pending_cancellation',
        'pending_failure',
        'failed_payment',
        'fixed_subscription_period_ended',
        'cancelled'
      )
      or v_recurrence not in ('monthly', 'quarterly', 'biannually', 'yearly', 'every_two_years')
    then
      raise exception 'Invalid Gumroad subscription record';
    end if;

    select user_id
      into v_existing_user_id
      from public.handy_gumroad_subscriptions
      where product_id = p_product_id
        and subscription_id = v_subscription_id
      for update;

    if found and v_existing_user_id <> p_user_id then
      raise exception 'Gumroad subscription owner mismatch';
    end if;

    insert into public.handy_gumroad_subscriptions (
      product_id,
      subscription_id,
      user_id,
      status,
      recurrence,
      cancelled_at,
      ended_at,
      failed_at,
      free_trial_ends_at,
      updated_at
    )
    values (
      p_product_id,
      v_subscription_id,
      p_user_id,
      v_status,
      v_recurrence,
      v_cancelled_at,
      v_ended_at,
      v_failed_at,
      v_free_trial_ends_at,
      now()
    )
    on conflict (product_id, subscription_id) do update
    set status = excluded.status,
        recurrence = excluded.recurrence,
        cancelled_at = excluded.cancelled_at,
        ended_at = excluded.ended_at,
        failed_at = excluded.failed_at,
        free_trial_ends_at = excluded.free_trial_ends_at,
        updated_at = excluded.updated_at
    where public.handy_gumroad_subscriptions.user_id = excluded.user_id;
  end loop;

  update public.handy_gumroad_subscriptions as existing
    set status = 'inactive',
        updated_at = now()
    where existing.user_id = p_user_id
      and existing.product_id = p_product_id
      and not exists (
        select 1
        from jsonb_array_elements(p_subscriptions) as current_subscriptions(value)
        where current_subscriptions.value->>'id' = existing.subscription_id
      );

  select exists (
    select 1
    from public.handy_gumroad_subscriptions
    where user_id = p_user_id
      and status in ('alive', 'payment_method_update_required', 'pending_cancellation', 'pending_failure')
      and (ended_at is null or ended_at > now())
      and (failed_at is null or failed_at > now())
  )
  into v_gumroad_active;

  select exists (
    select 1
    from public.handy_lemonsqueezy_subscriptions
    where user_id = p_user_id
      and (
        status in ('active', 'on_trial', 'past_due')
        or (status = 'cancelled' and ends_at > now())
      )
  )
  into v_lemonsqueezy_active;

  select is_premium, premium_tier
    into v_profile_is_premium, v_profile_tier
    from public.handy_profiles
    where id = p_user_id
    for update;

  if not found then
    raise exception 'Handy profile does not exist for billing account';
  end if;

  v_manual_premium := v_profile_is_premium
    and v_profile_tier in ('lifetime', 'active');
  select recurrence
    into v_premium_tier
    from public.handy_gumroad_subscriptions
    where user_id = p_user_id
      and status in ('alive', 'payment_method_update_required', 'pending_cancellation', 'pending_failure')
      and (ended_at is null or ended_at > now())
      and (failed_at is null or failed_at > now())
    order by case recurrence
      when 'monthly' then 1
      when 'yearly' then 2
      else 3
    end
    limit 1;

  if v_premium_tier is null then
    v_premium_tier := case
      when v_lemonsqueezy_active then 'yearly'
      when v_manual_premium then v_profile_tier
      else 'free'
    end;
  end if;

  update public.handy_profiles
    set is_premium = v_manual_premium or v_gumroad_active or v_lemonsqueezy_active,
        premium_tier = v_premium_tier,
        updated_at = now()
    where id = p_user_id;

  return jsonb_build_object(
    'is_premium', v_manual_premium or v_gumroad_active or v_lemonsqueezy_active,
    'premium_tier', v_premium_tier
  );
end;
$$;

revoke all on function public.sync_handy_gumroad_subscription_snapshot(uuid, text, text, jsonb)
  from public, anon, authenticated;
grant execute on function public.sync_handy_gumroad_subscription_snapshot(uuid, text, text, jsonb)
  to service_role;

notify pgrst, 'reload schema';
