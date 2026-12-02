revoke all privileges on table public.handy_profiles
  from public, anon, authenticated;

grant select on table public.handy_profiles to authenticated;

notify pgrst, 'reload schema';


