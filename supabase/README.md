# Supabase setup — fresh project only

This repository is the new KS Electro Solutions Super App. It must use a **new Supabase project**. Do not point it at the legacy attendance project and do not import legacy employee records.

## Current database work

Apply migrations in filename order in the SQL Editor of the new Supabase project:

1. `supabase/migrations/202612250001_attendance_foundation.sql`
   - Profiles and roles, locations, employees, supervisor-to-site assignments.
   - Attendance log schema, indexes, updated-at triggers and Row Level Security.
   - Direct attendance writes are intentionally not granted to app clients.
2. `supabase/migrations/202612250002_secure_gps_punches.sql`
   - Server-side clock-in and clock-out RPCs.
   - Validates authenticated employee, active assigned site, GPS coordinates, accuracy up to 50 metres, and configured geofence radius (default 200 metres).

## Important setup notes

- Do not run these migrations in the old production Supabase project.
- Create the first administrator through Supabase Auth, then create the matching `public.profiles` row with role `admin`.
- Add work sites to `public.locations`, then employee Auth users, profiles and employee rows. Assign each employee to a site.
- Add supervisor site scopes in `public.supervisor_locations`.
- Do not expose the Supabase service-role key in the PWA, APK, GitHub repository or browser.
- Configure the frontend only with the new project's URL and publishable/anon key after RLS is enabled.
- Camera selfie uploads, offline sync, supervisor approvals, shift auto-clock-out, overtime rules and payroll calculations are not yet implemented.
- Browser GPS can be spoofed on compromised devices. The geofence RPC is a server-side consistency check, not proof against all location spoofing. A later device-integrity / anti-fraud layer may be needed for high-assurance use.

## RPC interface

Authenticated employee sessions call:

- `public.attendance_clock_in(latitude, longitude, accuracy_m, shift_code)`
- `public.attendance_clock_out(latitude, longitude, accuracy_m, shift_code)`

Both return the created/updated attendance row UUID. The employee identity and assigned site are derived from the authenticated account, not accepted from client input.
