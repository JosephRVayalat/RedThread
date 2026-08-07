# Blood Donor Network

React (Vite) + Tailwind frontend, Supabase (Postgres + PostGIS) backend.

## What's already done
- Full React app: auth, donor dashboard, admin dashboard, live request tracking, analytics.
- SQL migration with schema, spatial functions, and RLS policies (`supabase/migrations/`).
- Broadcast Edge Function (`supabase/functions/dispatch-broadcast/`).

## What you need to do (search for `TODO (YOU)` in the code for the exact spots)

1. **Create a Supabase project**, then in SQL Editor run the full contents of
   `supabase/migrations/20260101000000_schema.sql`.
2. **Copy `.env.example` to `.env`** and fill in `VITE_SUPABASE_URL` /
   `VITE_SUPABASE_ANON_KEY` from Project Settings -> API.
3. **Enable Realtime replication** on `blood_requests`, `request_pledges`,
   and `notifications` (Database -> Replication in the dashboard).
4. **Deploy the Edge Function**:
   ```
   supabase functions deploy dispatch-broadcast
   supabase secrets set RESEND_API_KEY=... TWILIO_ACCOUNT_SID=... TWILIO_AUTH_TOKEN=... TWILIO_PHONE_NUMBER=...
   ```
   (Skip the secrets you don't have yet — the function degrades gracefully
   and just skips SMS/email if a key is missing, in-app notifications still work.)
5. **Promote yourself to admin** after registering once, via SQL Editor:
   ```sql
   UPDATE public.profiles SET role = 'admin' WHERE email = 'you@example.com';
   ```
6. `npm install && npm run dev`.

## Notes on design decisions
- Donor/hospital location capture uses free OpenStreetMap Nominatim for
  reverse geocoding — fine for development, swap for a paid geocoder
  before production (see `LocationPicker.jsx`).
- `public.profiles` rows are created by a Postgres trigger on
  `auth.users` (not a client-side insert), so it keeps working whether
  or not you enable email confirmation in Supabase Auth.
