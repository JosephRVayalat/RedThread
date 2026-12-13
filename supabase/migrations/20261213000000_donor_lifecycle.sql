-- ==============================================================
-- Donor lifecycle (run AFTER 20261208000000_broadcast_rate_limit.sql)
--
-- Run this file once in the Supabase SQL editor. It is safe to run
-- more than once.
--
-- What it changes:
--   1. Donation cooldown. A donor who gave blood is not alerted again
--      until donation_interval_days() (90 by default) have passed.
--   2. Marking a pledge "completed" now records the donation in the
--      database: it stamps the pledge's completed_at, sets the donor's
--      last_donated_at, adds one unit to the request and closes the
--      request when it has enough. The browser used to do the request
--      update itself, so two admins at once could miscount.
--   3. Signup creates the donor profile in the database, from the
--      signUp() metadata. It used to be inserted by the browser right
--      after signUp(), which fails when "Confirm email" is turned on
--      because there is no session yet.
--   4. "Requests near me" is one function, get_requests_near_me(),
--      that uses the signed-in donor (no donor id parameter to spoof),
--      falls back to the saved address when the browser gives no
--      location, and leaves out requests whose date has passed.
--   5. Open requests can only be read by signed-in users (they were
--      readable with the public anon key). Donors can also read any
--      request they pledged to, so their history keeps working after
--      the request closes.
--   6. Computed columns the app reads through the API:
--      blood_requests.hospital_lat / hospital_lng,
--      donor_profiles.location_lat / location_lng / donation_count /
--      next_eligible_on.
-- ==============================================================

-- 0. Settings ----------------------------------------------------
-- Days a donor must wait between whole-blood donations. India's
-- NBTC guideline is 90 days (men) / 120 days (women); the WHO and
-- many blood services use 56 days. Change the number and re-run
-- this statement to adjust it.
CREATE OR REPLACE FUNCTION public.donation_interval_days()
RETURNS INT
LANGUAGE sql
IMMUTABLE
AS $$ SELECT 90 $$;

-- 1. Pledges remember when they were completed -------------------
ALTER TABLE public.request_pledges
  ADD COLUMN IF NOT EXISTS completed_at TIMESTAMPTZ;

UPDATE public.request_pledges
   SET completed_at = pledged_at
 WHERE status = 'completed' AND completed_at IS NULL;

CREATE INDEX IF NOT EXISTS request_pledges_donor_idx
  ON public.request_pledges (donor_id, status);
CREATE INDEX IF NOT EXISTS request_pledges_completed_idx
  ON public.request_pledges (completed_at)
  WHERE status = 'completed';

-- 2. Completing a pledge records the donation --------------------
CREATE OR REPLACE FUNCTION public.record_completed_donation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NEW.status = 'completed' AND OLD.status IS DISTINCT FROM 'completed' THEN
    NEW.completed_at := COALESCE(NEW.completed_at, NOW());

    -- One more unit donated; close the request once it has enough.
    -- A single UPDATE row-locks the request, so concurrent
    -- completions are counted one after the other.
    UPDATE public.blood_requests
       SET units_fulfilled = LEAST(units_fulfilled + 1, units_required),
           status = CASE
                      WHEN units_fulfilled + 1 >= units_required THEN 'fulfilled'::public.request_status
                      ELSE status
                    END
     WHERE id = NEW.request_id;

    UPDATE public.donor_profiles
       SET last_donated_at = GREATEST(COALESCE(last_donated_at, '-infinity'::date),
                                      (NEW.completed_at AT TIME ZONE 'UTC')::date),
           updated_at = NOW()
     WHERE id = NEW.donor_id;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS record_completed_donation ON public.request_pledges;
CREATE TRIGGER record_completed_donation
  BEFORE UPDATE OF status ON public.request_pledges
  FOR EACH ROW EXECUTE FUNCTION public.record_completed_donation();

-- 3. Cooldown in the donor search used for alerts ----------------
CREATE OR REPLACE FUNCTION public.get_eligible_donors_for_request(p_request_id UUID)
RETURNS TABLE (donor_id UUID, distance_km NUMERIC, phone TEXT, email TEXT)
LANGUAGE plpgsql
STABLE
AS $$
DECLARE
  v_hospital GEOGRAPHY;
  v_group blood_type;
  v_radius_meters NUMERIC;
BEGIN
  SELECT hospital_location, blood_group, (radius_km * 1000)
    INTO v_hospital, v_group, v_radius_meters
    FROM public.blood_requests WHERE id = p_request_id;

  RETURN QUERY
  SELECT
    d.id AS donor_id,
    ROUND((ST_Distance(d.location, v_hospital) / 1000)::numeric, 2) AS distance_km,
    p.phone,
    p.email
  FROM public.donor_profiles d
  JOIN public.profiles p ON d.id = p.id
  WHERE d.is_available = TRUE
    AND (d.last_donated_at IS NULL
         OR d.last_donated_at + public.donation_interval_days() <= CURRENT_DATE)
    AND d.blood_group IN (SELECT compatible_group FROM public.get_compatible_donors(v_group))
    AND ST_DWithin(d.location, v_hospital, v_radius_meters)
  ORDER BY distance_km ASC;
END;
$$;

-- 4. Signup creates the donor profile ----------------------------
-- Reads blood_group, lat, lng and address from the signUp() metadata.
-- If any of them is missing or invalid the account is still created,
-- and the app asks the donor to finish their profile.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  meta  JSONB := COALESCE(NEW.raw_user_meta_data, '{}'::jsonb);
  v_lat DOUBLE PRECISION;
  v_lng DOUBLE PRECISION;
BEGIN
  INSERT INTO public.profiles (id, full_name, phone, email, role)
  VALUES (
    NEW.id,
    COALESCE(meta->>'full_name', ''),
    COALESCE(meta->>'phone', ''),
    NEW.email,
    'donor'
  );

  IF meta->>'blood_group' IN ('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-')
     AND meta->>'lat' ~ '^-?[0-9]+(\.[0-9]+)?$'
     AND meta->>'lng' ~ '^-?[0-9]+(\.[0-9]+)?$' THEN
    v_lat := (meta->>'lat')::double precision;
    v_lng := (meta->>'lng')::double precision;
    IF v_lat BETWEEN -90 AND 90 AND v_lng BETWEEN -180 AND 180 THEN
      INSERT INTO public.donor_profiles (id, blood_group, location, formatted_address)
      VALUES (
        NEW.id,
        (meta->>'blood_group')::public.blood_type,
        ST_SetSRID(ST_MakePoint(v_lng, v_lat), 4326)::geography,
        COALESCE(NULLIF(meta->>'address', ''), 'Location set on map')
      )
      ON CONFLICT (id) DO NOTHING;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

-- 5. Requests near the signed-in donor ---------------------------
DROP FUNCTION IF EXISTS public.get_eligible_requests_for_donor(UUID, NUMERIC, NUMERIC);

CREATE OR REPLACE FUNCTION public.get_requests_near_me(
  p_lat DOUBLE PRECISION DEFAULT NULL,
  p_lng DOUBLE PRECISION DEFAULT NULL
)
RETURNS TABLE (
  request_id UUID,
  hospital_name TEXT,
  hospital_address TEXT,
  blood_group blood_type,
  units_required INT,
  units_fulfilled INT,
  urgency request_urgency,
  required_date TIMESTAMPTZ,
  distance_km NUMERIC
)
LANGUAGE plpgsql
STABLE
AS $$
DECLARE
  v_origin GEOGRAPHY;
  v_group  blood_type;
BEGIN
  SELECT d.blood_group,
         CASE
           WHEN p_lat IS NOT NULL AND p_lng IS NOT NULL
             THEN ST_SetSRID(ST_MakePoint(p_lng, p_lat), 4326)::geography
           ELSE d.location
         END
    INTO v_group, v_origin
    FROM public.donor_profiles d
   WHERE d.id = auth.uid();

  IF v_group IS NULL THEN
    RETURN; -- not a donor, or profile not finished yet
  END IF;

  RETURN QUERY
  SELECT
    r.id,
    r.hospital_name,
    r.hospital_address,
    r.blood_group,
    r.units_required,
    r.units_fulfilled,
    r.urgency,
    r.required_date,
    ROUND((ST_Distance(r.hospital_location, v_origin) / 1000)::numeric, 1)
  FROM public.blood_requests r
  WHERE r.status = 'open'
    AND r.required_date >= NOW()
    AND v_group IN (SELECT compatible_group FROM public.get_compatible_donors(r.blood_group))
    AND ST_DWithin(r.hospital_location, v_origin, r.radius_km * 1000)
  ORDER BY r.urgency DESC, r.required_date ASC, 9 ASC;
END;
$$;

REVOKE ALL ON FUNCTION public.get_requests_near_me(DOUBLE PRECISION, DOUBLE PRECISION) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_requests_near_me(DOUBLE PRECISION, DOUBLE PRECISION) TO authenticated;

-- 6. Who can read requests ---------------------------------------
DROP POLICY IF EXISTS "Donors view requests" ON public.blood_requests;
CREATE POLICY "Donors view requests" ON public.blood_requests
  FOR SELECT TO authenticated
  USING (
    status = 'open'
    OR EXISTS (
      SELECT 1 FROM public.request_pledges p
       WHERE p.request_id = blood_requests.id
         AND p.donor_id = auth.uid()
    )
  );

-- 7. Computed columns (select them by name, e.g. "*, hospital_lat") -
CREATE OR REPLACE FUNCTION public.hospital_lat(public.blood_requests)
RETURNS DOUBLE PRECISION LANGUAGE sql STABLE SET search_path = public, extensions
AS $$ SELECT ST_Y($1.hospital_location::geometry) $$;

CREATE OR REPLACE FUNCTION public.hospital_lng(public.blood_requests)
RETURNS DOUBLE PRECISION LANGUAGE sql STABLE SET search_path = public, extensions
AS $$ SELECT ST_X($1.hospital_location::geometry) $$;

CREATE OR REPLACE FUNCTION public.location_lat(public.donor_profiles)
RETURNS DOUBLE PRECISION LANGUAGE sql STABLE SET search_path = public, extensions
AS $$ SELECT ST_Y($1.location::geometry) $$;

CREATE OR REPLACE FUNCTION public.location_lng(public.donor_profiles)
RETURNS DOUBLE PRECISION LANGUAGE sql STABLE SET search_path = public, extensions
AS $$ SELECT ST_X($1.location::geometry) $$;

CREATE OR REPLACE FUNCTION public.next_eligible_on(public.donor_profiles)
RETURNS DATE LANGUAGE sql STABLE
AS $$ SELECT $1.last_donated_at + public.donation_interval_days() $$;

-- Counts with the caller's own access rules: an admin sees every
-- donor's count, a donor only their own.
CREATE OR REPLACE FUNCTION public.donation_count(public.donor_profiles)
RETURNS INT LANGUAGE sql STABLE
AS $$
  SELECT COUNT(*)::int FROM public.request_pledges
   WHERE donor_id = $1.id AND status = 'completed'
$$;

-- 8. Pledging goes through one checked function -------------------
-- pledge_to_request() checks that the request is open and not past
-- its date, that the donor's group is compatible, and that the donor
-- is out of their cooldown by the date the blood is needed. It also
-- lets a donor pledge again after withdrawing (the unique key on
-- (request_id, donor_id) blocked a second insert before).
CREATE OR REPLACE FUNCTION public.pledge_to_request(p_request_id UUID)
RETURNS public.pledge_status
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_donor   public.donor_profiles;
  v_request public.blood_requests;
  v_status  public.pledge_status;
BEGIN
  SELECT * INTO v_donor FROM public.donor_profiles WHERE id = auth.uid();
  IF v_donor.id IS NULL THEN
    RAISE EXCEPTION 'Finish your donor profile before pledging' USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO v_request FROM public.blood_requests WHERE id = p_request_id;
  IF v_request.id IS NULL OR v_request.status <> 'open' THEN
    RAISE EXCEPTION 'This request is no longer open' USING ERRCODE = 'P0001';
  END IF;
  IF v_request.required_date < NOW() THEN
    RAISE EXCEPTION 'This request has passed its date' USING ERRCODE = 'P0001';
  END IF;
  IF v_donor.blood_group NOT IN (
       SELECT compatible_group FROM public.get_compatible_donors(v_request.blood_group)) THEN
    RAISE EXCEPTION 'Your blood group is not compatible with this request' USING ERRCODE = 'P0001';
  END IF;
  IF v_donor.last_donated_at IS NOT NULL
     AND v_donor.last_donated_at + public.donation_interval_days() > v_request.required_date::date THEN
    RAISE EXCEPTION 'You can donate again from %',
      to_char(v_donor.last_donated_at + public.donation_interval_days(), 'DD Mon YYYY')
      USING ERRCODE = 'P0001';
  END IF;

  INSERT INTO public.request_pledges (request_id, donor_id, status)
  VALUES (p_request_id, v_donor.id, 'willing')
  ON CONFLICT (request_id, donor_id) DO UPDATE
    SET status = 'willing', pledged_at = NOW()
    WHERE public.request_pledges.status = 'cancelled';

  SELECT status INTO v_status FROM public.request_pledges
   WHERE request_id = p_request_id AND donor_id = v_donor.id;
  RETURN v_status;
END;
$$;

REVOKE ALL ON FUNCTION public.pledge_to_request(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pledge_to_request(UUID) TO authenticated;

-- Donors no longer insert pledges directly; they withdraw with the
-- existing "Donors withdraw own pledges" policy.
DROP POLICY IF EXISTS "Donors create own pledges" ON public.request_pledges;

-- 9. Live updates --------------------------------------------------
-- The app listens for changes to these tables. Add any that are not
-- in the Realtime publication yet.
DO $$
DECLARE
  t TEXT;
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    FOREACH t IN ARRAY ARRAY['blood_requests', 'request_pledges', 'notifications'] LOOP
      IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables
         WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = t
      ) THEN
        EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', t);
      END IF;
    END LOOP;
  END IF;
END;
$$;
