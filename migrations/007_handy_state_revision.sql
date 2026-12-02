alter table public.handy_user_state
  add column if not exists revision uuid,
  add column if not exists expected_revision uuid;

update public.handy_user_state
set revision = pg_catalog.gen_random_uuid()
where revision is null;

alter table public.handy_user_state
  alter column revision set default pg_catalog.gen_random_uuid(),
  alter column revision set not null;

create or replace function public.guard_handy_user_state_revision()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
begin
  if tg_op = 'UPDATE' then
    if new.expected_revision is distinct from old.revision then
      raise exception 'The Handy cloud copy changed before this update.'
        using errcode = '40001';
    end if;
  end if;

  new.revision := pg_catalog.gen_random_uuid();
  new.expected_revision := null;
  new.updated_at := pg_catalog.clock_timestamp();
  return new;
end;
$$;

revoke all on function public.guard_handy_user_state_revision() from public, anon, authenticated;

drop trigger if exists guard_handy_user_state_revision
  on public.handy_user_state;
create trigger guard_handy_user_state_revision
  before insert or update on public.handy_user_state
  for each row
  execute function public.guard_handy_user_state_revision();

notify pgrst, 'reload schema';
