create table if not exists public.handy_sync_encryption_keys (
  user_id uuid primary key references auth.users(id) on delete cascade,
  password_wrap jsonb,
  recovery_wrap jsonb,
  key_version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.handy_sync_encryption_keys enable row level security;

drop policy if exists "Users manage their Handy sync encryption keys"
  on public.handy_sync_encryption_keys;
create policy "Users manage their Handy sync encryption keys"
  on public.handy_sync_encryption_keys
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

grant select, insert, update
  on table public.handy_sync_encryption_keys
  to authenticated;

notify pgrst, 'reload schema';
