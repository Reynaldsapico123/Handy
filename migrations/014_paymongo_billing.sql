create table if not exists public.handy_paymongo_customers (
  user_id uuid primary key references auth.users(id) on delete cascade,
  paymongo_customer_id text not null unique check (paymongo_customer_id ~ '^cus_[A-Za-z0-9]+$'),
  created_at timestamptz not null default now()
);

create table if not exists public.handy_paymongo_subscriptions (
  subscription_id text primary key check (subscription_id ~ '^sub_[A-Za-z0-9]+$'),
  user_id uuid not null references auth.users(id) on delete cascade,
  paymongo_customer_id text not null references public.handy_paymongo_customers(paymongo_customer_id),
  plan_id text not null check (plan_id ~ '^plan_[A-Za-z0-9_-]{1,128}$'),
  status text not null check (
    status in ('incomplete', 'incomplete_cancelled', 'active', 'past_due', 'unpaid', 'cancelled')
  ),
  updated_at timestamptz not null
);

create index if not exists handy_paymongo_subscriptions_user_status_idx
  on public.handy_paymongo_subscriptions (user_id, status);

create table if not exists public.handy_paymongo_one_time_payments (
  payment_intent_id text primary key check (payment_intent_id ~ '^pi_[A-Za-z0-9]+$'),
  user_id uuid not null references auth.users(id) on delete cascade,
  amount integer not null check (amount = 9900),
  status text not null check (status in ('pending', 'paid', 'failed')),
  paid_at timestamptz,
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  check (
    (status = 'paid' and paid_at is not null and expires_at is not null)
    or (status <> 'paid' and paid_at is null and expires_at is null)
  )
);

create index if not exists handy_paymongo_one_time_payments_user_expiry_idx
  on public.handy_paymongo_one_time_payments (user_id, expires_at);

create table if not exists public.handy_paymongo_webhook_events (
  event_id text primary key check (event_id ~ '^evt_[A-Za-z0-9]+$'),
  event_name text not null,
  received_at timestamptz not null default now()
);

alter table public.handy_paymongo_customers enable row level security;
alter table public.handy_paymongo_subscriptions enable row level security;
alter table public.handy_paymongo_one_time_payments enable row level security;
alter table public.handy_paymongo_webhook_events enable row level security;

revoke all privileges on table public.handy_paymongo_customers
  from public, anon, authenticated;
revoke all privileges on table public.handy_paymongo_subscriptions
  from public, anon, authenticated;
revoke all privileges on table public.handy_paymongo_one_time_payments
  from public, anon, authenticated;
revoke all privileges on table public.handy_paymongo_webhook_events
  from public, anon, authenticated;

create or replace function public.refresh_handy_premium_entitlement(
  p_user_id uuid,
  p_gumroad_product_id text
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_profile_is_premium boolean;
  v_profile_tier text;
  v_manual_premium boolean;
  v_gumroad_monthly boolean;
  v_gumroad_other boolean;
  v_lemonsqueezy_active boolean;
  v_paymongo_subscription_active boolean;
  v_paymongo_one_time_active boolean;
  v_is_premium boolean;
  v_premium_tier text;
begin
  if p_user_id is null
    or p_gumroad_product_id is null
    or length(p_gumroad_product_id) > 128
  then
    raise exception 'Premium account is required';
  end if;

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

  select exists (
      select 1
      from public.handy_gumroad_subscriptions
      where user_id = p_user_id
        and product_id = p_gumroad_product_id
        and recurrence = 'monthly'
        and status in ('alive', 'payment_method_update_required', 'pending_cancellation', 'pending_failure')
        and (ended_at is null or ended_at > now())
        and (failed_at is null or failed_at > now())
    ),
    exists (
      select 1
      from public.handy_gumroad_subscriptions
      where user_id = p_user_id
        and product_id = p_gumroad_product_id
        and recurrence <> 'monthly'
        and status in ('alive', 'payment_method_update_required', 'pending_cancellation', 'pending_failure')
        and (ended_at is null or ended_at > now())
        and (failed_at is null or failed_at > now())
    )
    into v_gumroad_monthly, v_gumroad_other;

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

  select exists (
    select 1
    from public.handy_paymongo_subscriptions
    where user_id = p_user_id
      and status in ('active', 'past_due')
  )
  into v_paymongo_subscription_active;

  select exists (
    select 1
    from public.handy_paymongo_one_time_payments
    where user_id = p_user_id
      and status = 'paid'
      and expires_at > now()
  )
  into v_paymongo_one_time_active;

  v_is_premium := v_manual_premium
    or v_gumroad_monthly
    or v_gumroad_other
    or v_lemonsqueezy_active
    or v_paymongo_subscription_active
    or v_paymongo_one_time_active;

  v_premium_tier := case
    when v_manual_premium then v_profile_tier
    when v_paymongo_subscription_active or v_paymongo_one_time_active or v_gumroad_monthly then 'monthly'
    when v_gumroad_other then (
      select recurrence
      from public.handy_gumroad_subscriptions
      where user_id = p_user_id
        and product_id = p_gumroad_product_id
        and recurrence <> 'monthly'
        and status in ('alive', 'payment_method_update_required', 'pending_cancellation', 'pending_failure')
        and (ended_at is null or ended_at > now())
        and (failed_at is null or failed_at > now())
      order by case recurrence
        when 'yearly' then 1
        when 'quarterly' then 2
        when 'biannually' then 3
        else 4
      end
      limit 1
    )
    when v_lemonsqueezy_active then 'yearly'
    else 'free'
  end;

  update public.handy_profiles
    set is_premium = v_is_premium,
        premium_tier = v_premium_tier,
        updated_at = now()
    where id = p_user_id;

  return jsonb_build_object(
    'is_premium', v_is_premium,
    'premium_tier', v_premium_tier
  );
end;
$$;

revoke all on function public.refresh_handy_premium_entitlement(uuid, text)
  from public, anon, authenticated;
grant execute on function public.refresh_handy_premium_entitlement(uuid, text)
  to service_role;

create or replace function public.apply_paymongo_webhook_event(
  p_event_id text,
  p_event_name text,
  p_subscription_id text,
  p_customer_id text,
  p_plan_id text,
  p_subscription_status text,
  p_payment_intent_id text,
  p_payment_paid boolean,
  p_gumroad_product_id text,
  p_updated_at timestamptz
)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid;
  v_existing_user_id uuid;
begin
  if p_event_id is null
    or p_event_id !~ '^evt_[A-Za-z0-9]+$'
    or p_event_name is null
    or p_event_name not in (
      'payment.paid',
      'payment.failed',
      'subscription.created',
      'subscription.updated',
      'subscription.cancelled'
    )
    or p_updated_at is null
    or (p_subscription_id is not null and p_subscription_id !~ '^sub_[A-Za-z0-9]+$')
    or (p_customer_id is not null and p_customer_id !~ '^cus_[A-Za-z0-9]+$')
    or (p_plan_id is not null and p_plan_id !~ '^plan_[A-Za-z0-9_-]{1,128}$')
    or (p_subscription_status is not null and p_subscription_status not in (
      'incomplete', 'incomplete_cancelled', 'active', 'past_due', 'unpaid', 'cancelled'
    ))
    or (p_payment_intent_id is not null and p_payment_intent_id !~ '^pi_[A-Za-z0-9]+$')
    or p_payment_paid is null
    or p_gumroad_product_id is null
    or p_gumroad_product_id !~ '^[A-Za-z0-9_+/-]{1,128}={0,2}$'
  then
    raise exception 'Invalid PayMongo webhook event';
  end if;

  insert into public.handy_paymongo_webhook_events (event_id, event_name)
  values (p_event_id, p_event_name)
  on conflict (event_id) do nothing;

  if not found then
    return false;
  end if;

  if p_subscription_id is not null then
    if p_customer_id is null or p_plan_id is null or p_subscription_status is null then
      raise exception 'PayMongo subscription event is incomplete';
    end if;

    select user_id
      into v_user_id
      from public.handy_paymongo_customers
      where paymongo_customer_id = p_customer_id;

    if not found then
      raise exception 'PayMongo customer mapping does not exist';
    end if;

    select user_id
      into v_existing_user_id
      from public.handy_paymongo_subscriptions
      where subscription_id = p_subscription_id
      for update;
    if found and v_existing_user_id <> v_user_id then
      raise exception 'PayMongo subscription owner mismatch';
    end if;

    insert into public.handy_paymongo_subscriptions (
      subscription_id,
      user_id,
      paymongo_customer_id,
      plan_id,
      status,
      updated_at
    )
    values (
      p_subscription_id,
      v_user_id,
      p_customer_id,
      p_plan_id,
      p_subscription_status,
      p_updated_at
    )
    on conflict (subscription_id) do update
    set status = excluded.status,
        plan_id = excluded.plan_id,
        updated_at = excluded.updated_at
    where public.handy_paymongo_subscriptions.user_id = excluded.user_id
      and public.handy_paymongo_subscriptions.paymongo_customer_id = excluded.paymongo_customer_id
      and excluded.updated_at > public.handy_paymongo_subscriptions.updated_at;
  end if;

  if p_payment_intent_id is not null and p_payment_paid then
    update public.handy_paymongo_one_time_payments
      set status = 'paid',
          paid_at = now(),
          expires_at = now() + interval '30 days'
      where payment_intent_id = p_payment_intent_id
        and status in ('pending', 'failed')
      returning user_id into v_user_id;
  elsif p_payment_intent_id is not null and p_event_name = 'payment.failed' then
    update public.handy_paymongo_one_time_payments
      set status = 'failed'
      where payment_intent_id = p_payment_intent_id
        and status = 'pending'
      returning user_id into v_user_id;
  end if;

  if v_user_id is not null then
    perform public.refresh_handy_premium_entitlement(v_user_id, p_gumroad_product_id);
  end if;

  return true;
end;
$$;

revoke all on function public.apply_paymongo_webhook_event(
  text, text, text, text, text, text, text, boolean, text, timestamptz
) from public, anon, authenticated;
grant execute on function public.apply_paymongo_webhook_event(
  text, text, text, text, text, text, text, boolean, text, timestamptz
) to service_role;

notify pgrst, 'reload schema';
