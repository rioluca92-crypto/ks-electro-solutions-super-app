-- Employee email onboarding and automatic profile linkage.
alter table public.employees add column if not exists email text;
create unique index if not exists employees_email_lower_unique on public.employees (lower(email)) where email is not null;
create or replace function private.handle_new_auth_user()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare matched_employee public.employees%rowtype; assigned_role public.app_role := 'employee'; display_name text;
begin
 select * into matched_employee from public.employees e where lower(coalesce(e.email,''))=lower(coalesce(new.email,'')) and e.employment_status='active' and e.user_id is null limit 1;
 if lower(coalesce(new.email,''))=lower('kselectrosolutions@gmail.com') and not exists(select 1 from public.profiles where role='admin') then assigned_role:='admin'; end if;
 display_name:=coalesce(nullif(matched_employee.full_name,''),nullif(new.raw_user_meta_data->>'full_name',''),'KS User');
 insert into public.profiles(id,full_name,role,is_active) values(new.id,display_name,assigned_role,true) on conflict(id) do nothing;
 if matched_employee.id is not null then update public.employees set user_id=new.id where id=matched_employee.id and user_id is null; end if;
 return new;
end; $$;
revoke all on function private.handle_new_auth_user() from public,anon,authenticated;
drop trigger if exists on_auth_user_created_bootstrap_admin on auth.users;
drop trigger if exists on_auth_user_created_profile_link on auth.users;
create trigger on_auth_user_created_profile_link after insert on auth.users for each row execute function private.handle_new_auth_user();
