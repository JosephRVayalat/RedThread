-- Behaviour tests for the database rules. Run with supabase/tests/run.sh.
-- Each check raises an exception (and stops the run) when it fails.
\set ON_ERROR_STOP 1
\set QUIET 1

-- Test fixtures -------------------------------------------------
CREATE TEMP TABLE ids (name TEXT PRIMARY KEY, id UUID);
GRANT ALL ON ids TO anon, authenticated;

INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES
  ('00000000-0000-0000-0000-0000000000a1', 'admin@test', '{"full_name":"Asha Admin","phone":"+911"}'),
  ('00000000-0000-0000-0000-0000000000d1', 'd1@test',
     '{"full_name":"Dev One","phone":"+912","blood_group":"O-","lat":"9.9312","lng":"76.2673","address":"Kochi"}'),
  ('00000000-0000-0000-0000-0000000000d2', 'd2@test',
     '{"full_name":"Dee Two","phone":"+913","blood_group":"B+","lat":"not-a-number","lng":"76.2"}'),
  ('00000000-0000-0000-0000-0000000000d3', 'd3@test',
     '{"full_name":"Dan Three","phone":"+914","blood_group":"A+","lat":"9.95","lng":"76.28","address":"Ernakulam"}');
UPDATE public.profiles SET role = 'admin' WHERE id = '00000000-0000-0000-0000-0000000000a1';

DO $$
BEGIN
  ASSERT (SELECT COUNT(*) FROM public.profiles) = 4, 'every signup gets a profile';
  ASSERT EXISTS (SELECT 1 FROM public.donor_profiles WHERE id = '00000000-0000-0000-0000-0000000000d1'
                 AND blood_group = 'O-' AND formatted_address = 'Kochi'),
    'signup metadata creates the donor profile';
  ASSERT NOT EXISTS (SELECT 1 FROM public.donor_profiles WHERE id = '00000000-0000-0000-0000-0000000000d2'),
    'invalid location metadata skips the donor profile but keeps the account';
  ASSERT NOT EXISTS (SELECT 1 FROM public.donor_profiles WHERE id = '00000000-0000-0000-0000-0000000000a1'),
    'no blood group, no donor profile';
  RAISE NOTICE 'ok: signup creates profiles';
END $$;

-- Admin creates requests ------------------------------------------
SET ROLE authenticated;
SET request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
WITH x AS (
  INSERT INTO public.blood_requests (created_by, hospital_name, hospital_location, hospital_address,
                                     blood_group, units_required, urgency, radius_km, required_date)
  VALUES (auth.uid(), 'City Hospital', 'SRID=4326;POINT(76.27 9.94)', 'MG Road', 'A+', 2, 'urgent', 25,
          NOW() + INTERVAL '3 days')
  RETURNING id)
INSERT INTO ids SELECT 'r1', id FROM x;
WITH x AS (
  INSERT INTO public.blood_requests (created_by, hospital_name, hospital_location, hospital_address,
                                     blood_group, units_required, required_date)
  VALUES (auth.uid(), 'Old Hospital', 'SRID=4326;POINT(76.27 9.94)', 'X', 'A+', 1, NOW() - INTERVAL '1 day')
  RETURNING id)
INSERT INTO ids SELECT 'r_past', id FROM x;
WITH x AS (
  INSERT INTO public.blood_requests (created_by, hospital_name, hospital_location, hospital_address,
                                     blood_group, units_required, required_date)
  VALUES (auth.uid(), 'Soon Hospital', 'SRID=4326;POINT(76.27 9.94)', 'Y', 'O-', 1, NOW() + INTERVAL '10 days')
  RETURNING id)
INSERT INTO ids SELECT 'r_soon', id FROM x;
WITH x AS (
  INSERT INTO public.blood_requests (created_by, hospital_name, hospital_location, hospital_address,
                                     blood_group, units_required, required_date)
  VALUES (auth.uid(), 'Later Hospital', 'SRID=4326;POINT(76.27 9.94)', 'Z', 'O-', 1, NOW() + INTERVAL '120 days')
  RETURNING id)
INSERT INTO ids SELECT 'r_later', id FROM x;
RESET ROLE;

-- Anonymous visitors see nothing --------------------------------
SET ROLE anon;
SET request.jwt.claim.sub = '';
DO $$ BEGIN
  ASSERT (SELECT COUNT(*) FROM public.blood_requests) = 0, 'anon cannot list requests';
  RAISE NOTICE 'ok: anon cannot read requests';
END $$;
RESET ROLE;

-- Donor feed --------------------------------------------------------
SET ROLE authenticated;
SET request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000d1';
DO $$
DECLARE r1 UUID := (SELECT id FROM ids WHERE name = 'r1');
BEGIN
  ASSERT EXISTS (SELECT 1 FROM public.get_requests_near_me() WHERE request_id = r1),
    'O- donor sees nearby A+ request using saved location';
  ASSERT NOT EXISTS (SELECT 1 FROM public.get_requests_near_me() WHERE hospital_name = 'Old Hospital'),
    'past-due requests are hidden';
  ASSERT NOT EXISTS (SELECT 1 FROM public.get_requests_near_me(28.61, 77.21)),
    'live location far away (Delhi) finds nothing';
  RAISE NOTICE 'ok: donor feed';
END $$;

-- Pledge, withdraw, pledge again ----------------------------------
DO $$
DECLARE r1 UUID := (SELECT id FROM ids WHERE name = 'r1');
BEGIN
  ASSERT public.pledge_to_request(r1) = 'willing', 'first pledge';
  UPDATE public.request_pledges SET status = 'cancelled' WHERE request_id = r1 AND donor_id = auth.uid();
  ASSERT (SELECT status FROM public.request_pledges WHERE request_id = r1 AND donor_id = auth.uid()) = 'cancelled',
    'donor can withdraw';
  ASSERT public.pledge_to_request(r1) = 'willing', 'donor can pledge again after withdrawing';
  BEGIN
    UPDATE public.request_pledges SET status = 'confirmed' WHERE request_id = r1;
    RAISE EXCEPTION 'donor should not confirm own pledge';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    INSERT INTO public.request_pledges (request_id, donor_id) VALUES ((SELECT id FROM ids WHERE name = 'r_later'), auth.uid());
    RAISE EXCEPTION 'direct pledge insert should be refused';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    PERFORM public.pledge_to_request((SELECT id FROM ids WHERE name = 'r_past'));
    RAISE EXCEPTION 'pledging to a past request should fail';
  EXCEPTION WHEN raise_exception THEN
    ASSERT SQLERRM LIKE '%passed its date%' OR SQLERRM LIKE '%no longer open%', SQLERRM;
  END;
  RAISE NOTICE 'ok: pledge rules';
END $$;

SET request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000d3';
DO $$ BEGIN
  ASSERT public.pledge_to_request((SELECT id FROM ids WHERE name = 'r1')) = 'willing', 'second donor pledges';
  BEGIN
    PERFORM public.pledge_to_request((SELECT id FROM ids WHERE name = 'r_soon'));
    RAISE EXCEPTION 'A+ donor should not pledge to O- request';
  EXCEPTION WHEN raise_exception THEN
    ASSERT SQLERRM LIKE '%not compatible%', SQLERRM;
  END;
END $$;
RESET ROLE;

-- Admin completes donations ---------------------------------------
SET ROLE authenticated;
SET request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
UPDATE public.request_pledges SET status = 'confirmed'
 WHERE donor_id = '00000000-0000-0000-0000-0000000000d1';
UPDATE public.request_pledges SET status = 'completed'
 WHERE donor_id = '00000000-0000-0000-0000-0000000000d1';
DO $$
DECLARE r public.blood_requests := (SELECT b FROM public.blood_requests b JOIN ids ON ids.id = b.id WHERE name = 'r1');
BEGIN
  ASSERT r.units_fulfilled = 1 AND r.status = 'open', 'one unit recorded, request still open';
  ASSERT (SELECT last_donated_at FROM public.donor_profiles WHERE id = '00000000-0000-0000-0000-0000000000d1')
         = (NOW() AT TIME ZONE 'UTC')::date, 'last_donated_at set';
  ASSERT (SELECT completed_at IS NOT NULL FROM public.request_pledges
           WHERE donor_id = '00000000-0000-0000-0000-0000000000d1'), 'completed_at set';
  ASSERT NOT EXISTS (SELECT 1 FROM public.get_eligible_donors_for_request(r.id)
                     WHERE donor_id = '00000000-0000-0000-0000-0000000000d1'),
    'donor in cooldown is not alerted';
  ASSERT EXISTS (SELECT 1 FROM public.get_eligible_donors_for_request(r.id)
                 WHERE donor_id = '00000000-0000-0000-0000-0000000000d3'),
    'other compatible donor is alerted';
  ASSERT abs(public.hospital_lat(r) - 9.94) < 0.0001 AND abs(public.hospital_lng(r) - 76.27) < 0.0001,
    'hospital_lat/lng computed columns';
  RAISE NOTICE 'ok: completion recorded';
END $$;

-- Completing the same pledge twice does not double count
UPDATE public.request_pledges SET status = 'completed'
 WHERE donor_id = '00000000-0000-0000-0000-0000000000d1';
UPDATE public.request_pledges SET status = 'confirmed'
 WHERE donor_id = '00000000-0000-0000-0000-0000000000d3';
UPDATE public.request_pledges SET status = 'completed'
 WHERE donor_id = '00000000-0000-0000-0000-0000000000d3';
DO $$
DECLARE r public.blood_requests := (SELECT b FROM public.blood_requests b JOIN ids ON ids.id = b.id WHERE name = 'r1');
BEGIN
  ASSERT r.units_fulfilled = 2 AND r.status = 'fulfilled', format('request fulfilled at 2 units, got %s %s', r.units_fulfilled, r.status);
  RAISE NOTICE 'ok: request auto-fulfilled';
END $$;
RESET ROLE;

-- Donor history and cooldown ---------------------------------------
SET ROLE authenticated;
SET request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000d1';
DO $$
DECLARE d public.donor_profiles := (SELECT p FROM public.donor_profiles p WHERE id = auth.uid());
BEGIN
  ASSERT EXISTS (SELECT 1 FROM public.blood_requests WHERE hospital_name = 'City Hospital'),
    'donor still sees a fulfilled request they pledged to';
  ASSERT NOT EXISTS (SELECT 1 FROM public.blood_requests WHERE hospital_name = 'Old Hospital' AND status <> 'open'),
    'sanity';
  ASSERT public.donation_count(d) = 1, 'donation_count';
  ASSERT public.next_eligible_on(d) = d.last_donated_at + 90, 'next_eligible_on';
  ASSERT abs(public.location_lat(d) - 9.9312) < 0.0001, 'location_lat';
  ASSERT (SELECT COUNT(*) FROM public.donor_profiles) = 1, 'donor reads only own donor profile';
  BEGIN
    PERFORM public.pledge_to_request((SELECT id FROM ids WHERE name = 'r_soon'));
    RAISE EXCEPTION 'pledge during cooldown should fail';
  EXCEPTION WHEN raise_exception THEN
    ASSERT SQLERRM LIKE 'You can donate again from%', SQLERRM;
  END;
  ASSERT public.pledge_to_request((SELECT id FROM ids WHERE name = 'r_later')) = 'willing',
    'pledge allowed when blood is needed after cooldown ends';
  RAISE NOTICE 'ok: cooldown';
END $$;

SET request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000d2';
DO $$ BEGIN
  ASSERT NOT EXISTS (SELECT 1 FROM public.blood_requests WHERE hospital_name = 'City Hospital'),
    'other donors cannot see fulfilled requests';
  ASSERT NOT EXISTS (SELECT 1 FROM public.get_requests_near_me()), 'no donor profile, empty feed';
  BEGIN
    PERFORM public.pledge_to_request((SELECT id FROM ids WHERE name = 'r_later'));
    RAISE EXCEPTION 'pledge without donor profile should fail';
  EXCEPTION WHEN raise_exception THEN
    ASSERT SQLERRM LIKE 'Finish your donor profile%', SQLERRM;
  END;
  RAISE NOTICE 'ok: visibility';
END $$;
RESET ROLE;

DO $$ BEGIN
  ASSERT (SELECT COUNT(*) FROM pg_publication_tables WHERE pubname = 'supabase_realtime') = 3,
    'realtime publication covers 3 tables';
  RAISE NOTICE 'ok: realtime publication';
END $$;

\echo 'All database tests passed.'
