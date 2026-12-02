do $$
begin
  begin
    alter publication supabase_realtime add table public.handy_user_state;
  exception
    when duplicate_object then null;
  end;
end;
$$;

notify pgrst, 'reload schema';
