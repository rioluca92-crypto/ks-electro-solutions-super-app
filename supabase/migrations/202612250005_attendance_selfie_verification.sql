-- Private attendance selfie storage and mandatory selfie-backed GPS punches.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('attendance-selfies', 'attendance-selfies', false, 1572864, array['image/jpeg'])
on conflict (id) do update
set public = false, file_size_limit = 1572864, allowed_mime_types = array['image/jpeg'];

drop policy if exists attendance_selfies_upload_own_folder on storage.objects;
create policy attendance_selfies_upload_own_folder
on storage.objects for insert to authenticated
with check (
  bucket_id = 'attendance-selfies'
  and (storage.foldername(name))[1] = (select auth.uid()::text)
  and name ~ ('^' || (select auth.uid()::text) || '/[0-9a-f-]{36}-(in|out)[.]jpg$')
);

drop policy if exists attendance_selfies_read_own_or_managed on storage.objects;
create policy attendance_selfies_read_own_or_managed
on storage.objects for select to authenticated
using (
  bucket_id = 'attendance-selfies'
  and (
    (storage.foldername(name))[1] = (select auth.uid()::text)
    or exists (
      select 1 from public.attendance_logs a
      where (a.in_selfie_path = storage.objects.name or a.out_selfie_path = storage.objects.name)
        and private.can_manage_location(a.location_id)
    )
  )
);

drop function if exists public.attendance_clock_in(double precision, double precision, double precision, text);
drop function if exists public.attendance_clock_out(double precision, double precision, double precision, text);

create function public.attendance_clock_in(
  p_latitude double precision, p_longitude double precision, p_accuracy_m double precision,
  p_selfie_path text, p_shift_code text default 'GENERAL'
) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_employee public.employees%rowtype;
  v_location_id uuid;
  v_log_id uuid;
  v_work_date date := (now() at time zone 'Asia/Kolkata')::date;
begin
  v_location_id := private.validate_employee_punch_location(p_latitude, p_longitude, p_accuracy_m);
  if p_selfie_path is null
     or p_selfie_path !~ ('^' || auth.uid()::text || '/[0-9a-f-]{36}-in[.]jpg$')
     or not exists (select 1 from storage.objects where bucket_id = 'attendance-selfies' and name = p_selfie_path) then
    raise exception 'A valid uploaded clock-in selfie is required' using errcode = '22023';
  end if;
  select * into v_employee from public.employees
  where user_id = auth.uid() and employment_status = 'active' limit 1;
  if p_shift_code is null or p_shift_code !~ '^[A-Za-z0-9_-]{1,24}$' then
    raise exception 'Invalid shift code' using errcode = '22023';
  end if;
  insert into public.attendance_logs (
    employee_id, location_id, work_date, shift_code, status, clock_in,
    in_latitude, in_longitude, in_accuracy_m, in_selfie_path
  ) values (
    v_employee.id, v_location_id, v_work_date, upper(p_shift_code), 'present', now(),
    p_latitude, p_longitude, p_accuracy_m, p_selfie_path
  ) returning id into v_log_id;
  return v_log_id;
exception when unique_violation then
  raise exception 'Attendance already clocked in for this shift and date' using errcode = '23505';
end;
$$;

create function public.attendance_clock_out(
  p_latitude double precision, p_longitude double precision, p_accuracy_m double precision,
  p_selfie_path text, p_shift_code text default 'GENERAL'
) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_employee public.employees%rowtype;
  v_location_id uuid;
  v_log_id uuid;
begin
  v_location_id := private.validate_employee_punch_location(p_latitude, p_longitude, p_accuracy_m);
  if p_selfie_path is null
     or p_selfie_path !~ ('^' || auth.uid()::text || '/[0-9a-f-]{36}-out[.]jpg$')
     or not exists (select 1 from storage.objects where bucket_id = 'attendance-selfies' and name = p_selfie_path) then
    raise exception 'A valid uploaded clock-out selfie is required' using errcode = '22023';
  end if;
  select * into v_employee from public.employees
  where user_id = auth.uid() and employment_status = 'active' limit 1;
  if p_shift_code is null or p_shift_code !~ '^[A-Za-z0-9_-]{1,24}$' then
    raise exception 'Invalid shift code' using errcode = '22023';
  end if;
  update public.attendance_logs
  set clock_out = now(), out_latitude = p_latitude, out_longitude = p_longitude,
      out_accuracy_m = p_accuracy_m, out_selfie_path = p_selfie_path
  where employee_id = v_employee.id and location_id = v_location_id
    and shift_code = upper(p_shift_code) and clock_in is not null
    and clock_in <= now() and clock_out is null
  returning id into v_log_id;
  if v_log_id is null then
    raise exception 'No open clock-in found for this shift' using errcode = 'P0002';
  end if;
  return v_log_id;
end;
$$;

revoke all on function public.attendance_clock_in(double precision,double precision,double precision,text,text) from public, anon, authenticated;
revoke all on function public.attendance_clock_out(double precision,double precision,double precision,text,text) from public, anon, authenticated;
grant execute on function public.attendance_clock_in(double precision,double precision,double precision,text,text) to authenticated;
grant execute on function public.attendance_clock_out(double precision,double precision,double precision,text,text) to authenticated;

comment on function public.attendance_clock_in(double precision,double precision,double precision,text,text) is
'Requires an uploaded private clock-in selfie, validates authenticated employee, active assigned site, GPS accuracy <=50m and configured geofence.';
comment on function public.attendance_clock_out(double precision,double precision,double precision,text,text) is
'Requires an uploaded private clock-out selfie, validates authenticated employee, active assigned site, GPS accuracy <=50m and configured geofence.';
