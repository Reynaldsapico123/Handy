create table if not exists public.handy_lemonsqueezy_subscriptions (
  store_id bigint not null check (store_id > 0),
  subscription_id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  variant_id bigint not null check (variant_id > 0),
  customer_id bigint not null check (customer_id > 0),
  status text not null check (
    status in ('on_trial', 'active', 'paused', 'past_due', 'unpaid', 'cancelled', 'expired')
  ),
  renews_at timestamptz,
  ends_at timestamptz,
  updated_at timestamptz not null,
  primary key (store_id, subscription_id)
);

create index if not exists handy_lemonsqueezy_subscriptions_user_id_idx
  on public.handy_lemonsqueezy_subscriptions (user_id);

alter table public.handy_lemonsqueezy_subscriptions enable row level security;
revoke all privileges on table public.handy_lemonsqueezy_subscriptions
  from public, anon, authenticated;

create table if not exists public.handy_billing_webhook_events (
  event_id text primary key check (event_id ~ '^[0-9a-f]{64}$'),
  event_name text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  received_at timestamptz not null default now()
);

alter table public.handy_billing_webhook_events enable row level security;
revoke all privileges on table public.handy_billing_webhook_events
  from public, anon, authenticated;

create or replace function public.apply_lemonsqueezy_subscription_event(
  p_event_id text,
  p_event_name text,
  p_user_id uuid,
  p_store_id bigint,
  p_variant_id bigint,
  p_subscription_id text,
  p_customer_id bigint,
  p_status text,
  p_renews_at timestamptz,
  p_ends_at timestamptz,
  p_updated_at timestamptz
)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_existing_user_id uuid;
begin
  if p_event_id is null
    or p_event_id !~ '^[0-9a-f]{64}$'
    or p_event_name is null
    or p_event_name not in (
      'subscription_created',
      'subscription_updated',
      'subscription_cancelled',
      'subscription_resumed',
      'subscription_expired',
      'subscription_paused',
      'subscription_unpaused'
    )
    or p_user_id is null
    or p_store_id is null
    or p_store_id <= 0
    or p_variant_id is null
    or p_variant_id <= 0
    or p_customer_id is null
    or p_customer_id <= 0
    or p_subscription_id is null
    or p_subscription_id !~ '^[1-9][0-9]*$'
    or p_status is null
    or p_status not in ('on_trial', 'active', 'paused', 'past_due', 'unpaid', 'cancelled', 'expired')
    or p_updated_at is null
  then
    raise exception 'Invalid Lemon Squeezy subscription event';
  end if;

  insert into public.handy_billing_webhook_events (event_id, event_name, user_id)
  values (p_event_id, p_event_name, p_user_id)
  on conflict (event_id) do nothing;

  if not found then
    return false;
  end if;

  select user_id
    into v_existing_user_id
    from public.handy_lemonsqueezy_subscriptions
    where store_id = p_store_id
      and subscription_id = p_subscription_id
    for update;

  if found and v_existing_user_id <> p_user_id then
    raise exception 'Lemon Squeezy subscription owner mismatch';
  end if;

  insert into public.handy_lemonsqueezy_subscriptions (
    store_id,
    subscription_id,
    user_id,
    variant_id,
    customer_id,
    status,
    renews_at,
    ends_at,
    updated_at
  )
  values (
    p_store_id,
    p_subscription_id,
    p_user_id,
    p_variant_id,
    p_customer_id,
    p_status,
    p_renews_at,
    p_ends_at,
    p_updated_at
  )
  on conflict (store_id, subscription_id) do update
  set variant_id = excluded.variant_id,
      customer_id = excluded.customer_id,
      status = excluded.status,
      renews_at = excluded.renews_at,
      ends_at = excluded.ends_at,
      updated_at = excluded.updated_at
  where public.handy_lemonsqueezy_subscriptions.user_id = excluded.user_id
    and excluded.updated_at > public.handy_lemonsqueezy_subscriptions.updated_at;

  update public.handy_profiles
  set is_premium = exists (
        select 1
        from public.handy_lemonsqueezy_subscriptions
        where user_id = p_user_id
          and (
            status in ('active', 'on_trial', 'past_due')
            or (status = 'cancelled' and ends_at > now())
          )
      ),
      premium_tier = case
        when exists (
          select 1
          from public.handy_lemonsqueezy_subscriptions
          where user_id = p_user_id
            and (
              status in ('active', 'on_trial', 'past_due')
              or (status = 'cancelled' and ends_at > now())
            )
        ) then 'yearly'
        else 'free'
      end,
      updated_at = now()
  where id = p_user_id;

  if not found then
    raise exception 'Handy profile does not exist for billing account';
  end if;

  return true;
end;
$$;

revoke all on function public.apply_lemonsqueezy_subscription_event(
  text, text, uuid, bigint, bigint, text, bigint, text, timestamptz, timestamptz, timestamptz
) from public, anon, authenticated;
grant execute on function public.apply_lemonsqueezy_subscription_event(
  text, text, uuid, bigint, bigint, text, bigint, text, timestamptz, timestamptz, timestamptz
) to service_role;

revoke all privileges on table public.handy_profiles
  from public, anon, authenticated;
grant select on table public.handy_profiles to authenticated;

notify pgrst, 'reload schema';
