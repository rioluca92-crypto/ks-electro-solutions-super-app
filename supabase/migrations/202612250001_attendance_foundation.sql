-- KS Electro Solutions Super App
-- Fresh attendance foundation. Run ONLY in the NEW Supabase project.
-- No legacy tables or employee data are imported.

create extension if not exists pgcrypto;

create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create type public.app_role as enum ('admin','hr','supervisor','employee');
create type public.attendance_status as enum ('present','half_day','absent','holiday','leave');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  role public.app_role not null default 'employee',
  phone text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.locations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  address text,
  latitude double precision not null check (latitude between -90 and 90),
  longitude double precision not null check (longitude between -180 and 180),
  geofence_radius_m integer not null default 200 check (geofence_radius_m between 25 and 2000),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.employees (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references public.profiles(id) on delete set null,
  employee_code text not null unique,
  full_name text not null,
  phone text,
  designation text,
  assigned_location_id uuid references public.locations(id) on delete set null,
  joining_date date,
  employment_status text not null default 'active'
    check (employment_status in ('active','inactive','left')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.supervisor_locations (
  supervisor_id uuid not null references public.profiles(id) on delete cascade,
  location_id uuid not null references public.locations(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (supervisor_id, location_id)
);

create table public.attendance_logs (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references public.employees(id) on delete restrict,
  location_id uuid not null references public.locations(id) on delete restrict,
  work_date date not null default (now() at time zone 'Asia/Kolkata')::date,
  shift_code text not null default 'GENERAL',
  status public.attendance_status not null default 'present',
  clock_in timestamptz,
  clock_out timestamptz,
  in_latitude double precision,
  in_longitude double precision,
  in_accuracy_m double precision,
  out_latitude double precision,
  out_longitude double precision,
  out_accuracy_m double precision,
  in_selfie_path text,
  out_selfie_path text,
  total_minutes integer generated always as (
    case when clock_in is not null and clock_out is not null
      then greatest(0, floor(extract(epoch from (clock_out - clock_in)) / 60)::integer)
      else null end
  ) stored,
  is_manual_entry boolean not null default false,
  approved_by uuid references public.profiles(id) on delete set null,
  approved_at timestamptz,
  remarks text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint attendance_one_shift_per_day unique (employee_id, work_date, shift_code),
  constraint clock_order check (clock_out is null or clock_in is not null and clock_out >= clock_in),
  constraint in_lat_valid check (in_latitude is null or in_latitude between -90 and 90),
  constraint in_lon_valid check (in_longitude is null or in_longitude between -180 and 180),
  constraint out_lat_valid check (out_latitude is null or out_latitude between -90 and 90),
  constraint out_lon_valid check (out_longitude is null or out_longitude between -180 and 180)
);

create index attendance_work_date_idx on public.attendance_logs(work_date);
create index attendance_location_date_idx on public.attendance_logs(location_id, work_date);
create index employees_assigned_location_idx on public.employees(assigned_location_id);

create or replace function public.touch_updated_at()
returns trigger language plpgsql set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_touch_updated_at before update on public.profiles
for each row execute function public.touch_updated_at();
create trigger employees_touch_updated_at before update on public.employees
for each row execute function public.touch_updated_at();
create trigger attendance_touch_updated_at before update on public.attendance_logs
for each row execute function public.touch_updated_at();

-- Security-definer helpers avoid recursive RLS policy evaluation.
create or replace function private.current_app_role()
returns public.app_role
language sql stable security definer
set search_path = ''
as $$
  select p.role from public.profiles p
  where p.id = (select auth.uid()) and p.is_active = true
$$;

create or replace function private.can_manage_location(target_location uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select coalesce(
    private.current_app_role() in ('admin','hr')
    or (
      private.current_app_role() = 'supervisor'
      and exists (
        select 1 from public.supervisor_locations sl
        where sl.supervisor_id = (select auth.uid())
          and sl.location_id = target_location
      )
    ), false
  )
$$;

revoke all on function private.current_app_role() from public, anon;
revoke all on function private.can_manage_location(uuid) from public, anon;
grant execute on function private.current_app_role() to authenticated;
grant execute on function private.can_manage_location(uuid) to authenticated;

alter table public.profiles enable row level security;
alter table public.locations enable row level security;
alter table public.employees enable row level security;
alter table public.supervisor_locations enable row level security;
alter table public.attendance_logs enable row level security;

-- Profiles: users can read their own profile; HR/admin manage all profiles.
create policy profiles_read_self_or_admin on public.profiles
for select to authenticated
using (id = (select auth.uid()) or private.current_app_role() in ('admin','hr'));
create policy profiles_admin_manage on public.profiles
for all to authenticated
using (private.current_app_role() = 'admin')
with check (private.current_app_role() = 'admin');

-- Locations: authenticated staff can see active sites; only admin/HR manage.
create policy locations_read_active on public.locations
for select to authenticated using (is_active or private.current_app_role() in ('admin','hr'));
create policy locations_admin_manage on public.locations
for all to authenticated
using (private.current_app_role() in ('admin','hr'))
with check (private.current_app_role() in ('admin','hr'));

-- Employees: employees can see their own record; managers see records in scope.
create policy employees_read_scope on public.employees
for select to authenticated
using (
  user_id = (select auth.uid())
  or private.current_app_role() in ('admin','hr')
  or (assigned_location_id is not null and private.can_manage_location(assigned_location_id))
);
create policy employees_manager_manage on public.employees
for all to authenticated
using (
  private.current_app_role() in ('admin','hr')
  or (assigned_location_id is not null and private.can_manage_location(assigned_location_id))
)
with check (
  private.current_app_role() in ('admin','hr')
  or (assigned_location_id is not null and private.can_manage_location(assigned_location_id))
);

create policy supervisor_locations_read_scope on public.supervisor_locations
for select to authenticated
using (
  supervisor_id = (select auth.uid())
  or private.current_app_role() in ('admin','hr')
);

-- Attendance: employees read own logs; managers read logs for assigned sites.
create policy attendance_read_scope on public.attendance_logs
for select to authenticated
using (
  exists (
    select 1 from public.employees e
    where e.id = attendance_logs.employee_id and e.user_id = (select auth.uid())
  )
  or private.can_manage_location(location_id)
);

-- Deliberately no direct client INSERT/UPDATE/DELETE policy for attendance.
-- Punching and supervisor corrections must be added through validated server RPCs
-- so the server can enforce geofence distance, GPS accuracy, shift rules and audit trail.

grant usage on schema public to authenticated;
grant select on public.profiles, public.locations, public.employees,
  public.supervisor_locations, public.attendance_logs to authenticated;
grant insert, update, delete on public.profiles, public.locations, public.employees,
  public.supervisor_locations to authenticated;

comment on table public.attendance_logs is
'Attendance source of truth. Client writes are intentionally blocked until secure server-side punch RPCs are installed.';
