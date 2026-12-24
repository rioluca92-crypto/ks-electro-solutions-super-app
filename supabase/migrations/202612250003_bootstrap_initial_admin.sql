-- Bootstrap exactly one initial administrator for the NEW KS Super App.
-- The role is assigned only when this exact email creates an Auth account.
-- No password is stored or created by this migration.

create or replace function private.bootstrap_initial_admin()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if lower(coalesce(new.email, '')) = lower('kselectrosolutions@gmail.com')
     and not exists (
       select 1 from public.profiles where role = 'admin'
     ) then
    insert into public.profiles (id, full_name, role, is_active)
    values (
      new.id,
      coalesce(nullif(new.raw_user_meta_data ->> 'full_name', ''), 'KS Administrator'),
      'admin',
      true
    )
    on conflict (id) do update
      set role = 'admin', is_active = true;
  end if;
  return new;
end;
$$;

revoke all on function private.bootstrap_initial_admin() from public, anon, authenticated;

drop trigger if exists on_auth_user_created_bootstrap_admin on auth.users;
create trigger on_auth_user_created_bootstrap_admin
after insert on auth.users
for each row execute function private.bootstrap_initial_admin();
