create table if not exists public.handy_device_sessions (
  user_id uuid not null references auth.users(id) on delete cascade,
  device_id text not null,
  label text,
  last_seen_at timestamptz not null default now(),
  last_sync_at timestamptz,
  sign_out_after timestamptz,
  primary key (user_id, device_id)
);

alter table public.handy_device_sessions enable row level security;

drop policy if exists "Users manage their Handy device sessions"
  on public.handy_device_sessions;
create policy "Users manage their Handy device sessions"
  on public.handy_device_sessions for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

grant select, insert, update, delete
  on table public.handy_device_sessions
  to authenticated;

notify pgrst, 'reload schema';
