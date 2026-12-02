alter table public.handy_user_state_history enable row level security;

drop policy if exists "Users encrypt their own Handy state history"
  on public.handy_user_state_history;
create policy "Users encrypt their own Handy state history"
  on public.handy_user_state_history
  for update
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and state->>'format' = 'handy-encrypted-state'
    and state->>'version' = '1'
  );

grant update (state)
  on table public.handy_user_state_history
  to authenticated;

notify pgrst, 'reload schema';
