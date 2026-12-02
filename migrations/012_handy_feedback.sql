create table if not exists public.handy_feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  rating smallint not null check (rating between 1 and 5),
  category text not null check (category in ('bug', 'feature', 'accessibility', 'praise')),
  details text not null,
  page text,
  app_version text,
  build_id text,
  created_at timestamptz not null default now()
);

alter table public.handy_feedback enable row level security;

drop policy if exists "Users insert their own Handy feedback"
  on public.handy_feedback;
create policy "Users insert their own Handy feedback"
  on public.handy_feedback
  for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users read their own Handy feedback"
  on public.handy_feedback;
create policy "Users read their own Handy feedback"
  on public.handy_feedback
  for select
  using (auth.uid() = user_id);

grant select, insert
  on table public.handy_feedback
  to authenticated;

notify pgrst, 'reload schema';
