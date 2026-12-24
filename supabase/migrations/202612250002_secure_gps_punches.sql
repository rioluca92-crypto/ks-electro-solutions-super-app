-- Secure GPS punch RPCs for the NEW KS Super App database.
-- GPS coordinates are checked against the employee's assigned active site.
-- This is a server-side geofence check, not a guarantee against device GPS spoofing.

create or replace function public.distance_meters(
  lat1 double precision, lon1 double precision,
  lat2 double precision, lon2 double precision
) returns double precision
language sql immutable strict
set search_path = ''
as $$
  select 6371000 * acos(least(1.0, greatest(-1.0,
    sin(radians(lat1)) * sin(radians(lat2))
    + cos(radians(lat1)) * cos(radians(lat2))
    * cos(radians(lon2 - lon1))
  )))
$$;

create or replace function private.validate_employee_punch_location(
  p_latitude double precision,
  p_longitude double precision,
  p_accuracy_m double precision
) returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_employee public.employees%rowtype;
  v_location public.locations%rowtype;
  v_distance double precision;
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  if public.current_app_role() <> 'employee' then
    raise exception 'Employee account required' using errcode = '42501';
  end if;

  if p_latitude is null or p_longitude is null
     or p_latitude not between -90 and 90
     or p_longitude not between -180 and 180 then
    raise exception 'Invalid GPS coordinates' using errcode = '22023';
  end if;

  if p_accuracy_m is null or p_accuracy_m < 0 or p_accuracy_m > 50 then
    raise exception 'GPS accuracy must be 50 metres or better' using errcode = '22023';
  end if;

  select * into v_employee
  from public.employees
  where user_id = auth.uid() and employment_status = 'active'
  limit 1;

  if not found or v_employee.assigned_location_id is null then
    raise exception 'No active employee or assigned work site' using errcode = '42501';
  end if;

  select * into v_location
  from public.locations
  where id = v_employee.assigned_location_id and is_active = true;

  if not found then
    raise exception 'Assigned work site is inactive or missing' using errcode = '22023';
  end if;

  v_distance := public.distance_meters(
    p_latitude, p_longitude, v_location.latitude, v_location.longitude
  );

  if v_distance > v_location.geofence_radius_m then
    raise exception 'Outside assigned site geofence. Distance: % metres', round(v_distance)
      using errcode = '22023';
  end if;

  return v_location.id;
end;
$$;

create or replace function public.attendance_clock_in(
  p_latitude double precision,
  p_longitude double precision,
  p_accuracy_m double precision,
  p_shift_code text default 'GENERAL'
) returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_employee public.employees%rowtype;
  v_location_id uuid;
  v_log_id uuid;
  v_work_date date := (now() at time zone 'Asia/Kolkata')::date;
begin
  v_location_id := private.validate_employee_punch_location(
    p_latitude, p_longitude, p_accuracy_m
  );

  select * into v_employee
  from public.employees
  where user_id = auth.uid() and employment_status = 'active'
  limit 1;

  if p_shift_code is null or p_shift_code !~ '^[A-Za-z0-9_-]{1,24}$' then
    raise exception 'Invalid shift code' using errcode = '22023';
  end if;

  insert into public.attendance_logs (
    employee_id, location_id, work_date, shift_code, status,
    clock_in, in_latitude, in_longitude, in_accuracy_m
  ) values (
    v_employee.id, v_location_id, v_work_date, upper(p_shift_code), 'present',
    now(), p_latitude, p_longitude, p_accuracy_m
  )
  returning id into v_log_id;

  return v_log_id;
exception
  when unique_violation then
    raise exception 'Attendance already clocked in for this shift and date'
      using errcode = '23505';
end;
$$;

create or replace function public.attendance_clock_out(
  p_latitude double precision,
  p_longitude double precision,
  p_accuracy_m double precision,
  p_shift_code text default 'GENERAL'
) returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_employee public.employees%rowtype;
  v_location_id uuid;
  v_log_id uuid;
begin
  v_location_id := private.validate_employee_punch_location(
    p_latitude, p_longitude, p_accuracy_m
  );

  select * into v_employee
  from public.employees
  where user_id = auth.uid() and employment_status = 'active'
  limit 1;

  if p_shift_code is null or p_shift_code !~ '^[A-Za-z0-9_-]{1,24}
      out_latitude = p_latitude,
      out_longitude = p_longitude,
      out_accuracy_m = p_accuracy_m
  where employee_id = v_employee.id
    and location_id = v_location_id
    and shift_code = upper(p_shift_code)
    and clock_in is not null
    and clock_in <= now()
    and clock_out is null
  returning id into v_log_id;

  if v_log_id is null then
    raise exception 'No open clock-in found for this shift and date'
      using errcode = 'P0002';
  end if;

  return v_log_id;
end;
$$;

revoke all on function public.distance_meters(double precision,double precision,double precision,double precision) from public, anon, authenticated;
revoke all on function private.validate_employee_punch_location(double precision,double precision,double precision) from public, anon, authenticated;
revoke all on function public.attendance_clock_in(double precision,double precision,double precision,text) from public, anon, authenticated;
revoke all on function public.attendance_clock_out(double precision,double precision,double precision,text) from public, anon, authenticated;

create unique index if not exists attendance_one_open_shift_per_employee
  on public.attendance_logs(employee_id, shift_code)
  where clock_in is not null and clock_out is null;

grant execute on function public.attendance_clock_in(double precision,double precision,double precision,text) to authenticated;
grant execute on function public.attendance_clock_out(double precision,double precision,double precision,text) to authenticated;

comment on function public.attendance_clock_in(double precision,double precision,double precision,text) is
'Validates authenticated employee, assigned active site, GPS accuracy <=50m and configured geofence before clock-in.';
comment on function public.attendance_clock_out(double precision,double precision,double precision,text) is
'Validates authenticated employee, assigned active site, GPS accuracy <=50m and configured geofence before clock-out.';
 then
    raise exception 'Invalid shift code' using errcode = '22023';
  end if;

  update public.attendance_logs
  set clock_out = now(),
      out_latitude = p_latitude,
      out_longitude = p_longitude,
      out_accuracy_m = p_accuracy_m
  where employee_id = v_employee.id
    and location_id = v_location_id
    and work_date = v_work_date
    and shift_code = upper(p_shift_code)
    and clock_in is not null
    and clock_out is null
  returning id into v_log_id;

  if v_log_id is null then
    raise exception 'No open clock-in found for this shift and date'
      using errcode = 'P0002';
  end if;

  return v_log_id;
end;
$$;

revoke all on function public.distance_meters(double precision,double precision,double precision,double precision) from public, anon, authenticated;
revoke all on function private.validate_employee_punch_location(double precision,double precision,double precision) from public, anon, authenticated;
revoke all on function public.attendance_clock_in(double precision,double precision,double precision,text) from public, anon, authenticated;
revoke all on function public.attendance_clock_out(double precision,double precision,double precision,text) from public, anon, authenticated;

grant execute on function public.attendance_clock_in(double precision,double precision,double precision,text) to authenticated;
grant execute on function public.attendance_clock_out(double precision,double precision,double precision,text) to authenticated;

comment on function public.attendance_clock_in(double precision,double precision,double precision,text) is
'Validates authenticated employee, assigned active site, GPS accuracy <=50m and configured geofence before clock-in.';
comment on function public.attendance_clock_out(double precision,double precision,double precision,text) is
'Validates authenticated employee, assigned active site, GPS accuracy <=50m and configured geofence before clock-out.';
