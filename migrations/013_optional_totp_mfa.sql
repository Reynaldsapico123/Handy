create or replace function public.handy_mfa_aal_access_allowed()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    coalesce(auth.jwt()->>'aal' = 'aal2', false)
    or not exists (
      select 1
      from auth.mfa_factors
      where user_id = auth.uid()
        and factor_type = 'totp'
        and status = 'verified'
    );
$$;

revoke all on function public.handy_mfa_aal_access_allowed() from public, anon;
grant execute on function public.handy_mfa_aal_access_allowed() to authenticated;

drop policy if exists "Users read their own Handy profile"
  on public.handy_profiles;
create policy "Users read their own Handy profile"
  on public.handy_profiles for select
  using (
    auth.uid() = id
    and public.handy_mfa_aal_access_allowed()
  );

drop policy if exists "Users read their own Handy state"
  on public.handy_user_state;
create policy "Users read their own Handy state"
  on public.handy_user_state for select
  using (
    auth.uid() = user_id
    and public.handy_mfa_aal_access_allowed()
  );

drop policy if exists "Users insert their own Handy state"
  on public.handy_user_state;
create policy "Users insert their own Handy state"
  on public.handy_user_state for insert
  with check (
    auth.uid() = user_id
    and public.handy_mfa_aal_access_allowed()
  );

drop policy if exists "Users update their own Handy state"
  on public.handy_user_state;
create policy "Users update their own Handy state"
  on public.handy_user_state for update
  using (
    auth.uid() = user_id
    and public.handy_mfa_aal_access_allowed()
  )
  with check (
    auth.uid() = user_id
    and public.handy_mfa_aal_access_allowed()
  );

drop policy if exists "Owners manage their shared trips"
  on public.handy_shared_trips;
create policy "Owners manage their shared trips"
  on public.handy_shared_trips for all
  using (
    auth.uid() = owner_id
    and public.handy_mfa_aal_access_allowed()
  )
  with check (
    auth.uid() = owner_id
    and public.handy_mfa_aal_access_allowed()
  );

drop policy if exists "Public shared trips are readable by token"
  on public.handy_shared_trips;

drop policy if exists "Users read their own Handy state history"
  on public.handy_user_state_history;
create policy "Users read their own Handy state history"
  on public.handy_user_state_history for select
  using (
    auth.uid() = user_id
    and public.handy_mfa_aal_access_allowed()
  );

drop policy if exists "Users encrypt their own Handy state history"
  on public.handy_user_state_history;
create policy "Users encrypt their own Handy state history"
  on public.handy_user_state_history for update
  using (
    auth.uid() = user_id
    and public.handy_mfa_aal_access_allowed()
  )
  with check (
    auth.uid() = user_id
    and public.handy_mfa_aal_access_allowed()
    and state->>'format' = 'handy-encrypted-state'
    and state->>'version' = '1'
  );

drop policy if exists "Users manage their Handy device sessions"
  on public.handy_device_sessions;
create policy "Users manage their Handy device sessions"
  on public.handy_device_sessions for all
  using (
    auth.uid() = user_id
    and public.handy_mfa_aal_access_allowed()
  )
  with check (
    auth.uid() = user_id
    and public.handy_mfa_aal_access_allowed()
  );

drop policy if exists "Users manage their Handy sync encryption keys"
  on public.handy_sync_encryption_keys;
create policy "Users manage their Handy sync encryption keys"
  on public.handy_sync_encryption_keys for all
  using (
    auth.uid() = user_id
    and public.handy_mfa_aal_access_allowed()
  )
  with check (
    auth.uid() = user_id
    and public.handy_mfa_aal_access_allowed()
  );

drop policy if exists "Users insert their own Handy feedback"
  on public.handy_feedback;
create policy "Users insert their own Handy feedback"
  on public.handy_feedback for insert
  with check (
    auth.uid() = user_id
    and public.handy_mfa_aal_access_allowed()
  );

drop policy if exists "Users read their own Handy feedback"
  on public.handy_feedback;
create policy "Users read their own Handy feedback"
  on public.handy_feedback for select
  using (
    auth.uid() = user_id
    and public.handy_mfa_aal_access_allowed()
  );

notify pgrst, 'reload schema';
