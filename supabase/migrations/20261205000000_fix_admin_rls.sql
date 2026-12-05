-- ==============================================================
-- Fix admin access rules (run AFTER 20260101000000_schema.sql)
--
-- TODO (YOU): Run this file once against your Supabase project:
-- Dashboard -> SQL Editor -> paste this file -> Run.
-- It is safe to run more than once.
--
-- What it changes:
--   1. The admin policies looked up the caller's role with
--      (SELECT role FROM public.profiles ...) from inside policies.
--      On public.profiles itself that re-triggers the same policy,
--      which Postgres reports as "infinite recursion detected in
--      policy for relation profiles". They now call public.is_admin(),
--      a SECURITY DEFINER helper that reads profiles without RLS.
--   2. A user could change their own profiles.role to 'admin' (the
--      own-profile policy allowed any write). A trigger now blocks
--      role changes unless an admin, or the SQL editor / service
--      role, makes them.
--   3. Donors could set their own pledges to 'confirmed' or
--      'completed'. Donors can now only create a pledge as 'willing'
--      and withdraw it ('cancelled'); admins confirm and complete.
-- ==============================================================

-- 1. Admin check that bypasses RLS on profiles -------------------
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin'
  );
$$;

REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_admin() TO anon, authenticated, service_role;

-- 2. Recreate every admin policy on top of is_admin() ------------
-- (SELECT public.is_admin()) is wrapped in a SELECT so Postgres
-- evaluates it once per query instead of once per row.

DROP POLICY IF EXISTS "Admins read all profiles" ON public.profiles;
CREATE POLICY "Admins read all profiles" ON public.profiles
  FOR SELECT USING ((SELECT public.is_admin()));

DROP POLICY IF EXISTS "Admins read all donor profiles" ON public.donor_profiles;
CREATE POLICY "Admins read all donor profiles" ON public.donor_profiles
  FOR SELECT USING ((SELECT public.is_admin()));

DROP POLICY IF EXISTS "Admins manage requests" ON public.blood_requests;
CREATE POLICY "Admins manage requests" ON public.blood_requests
  FOR ALL USING ((SELECT public.is_admin()))
  WITH CHECK ((SELECT public.is_admin()));

DROP POLICY IF EXISTS "Admins manage all pledges" ON public.request_pledges;
CREATE POLICY "Admins manage all pledges" ON public.request_pledges
  FOR ALL USING ((SELECT public.is_admin()))
  WITH CHECK ((SELECT public.is_admin()));

-- 3. Only admins (or the SQL editor / service role) change roles --
CREATE OR REPLACE FUNCTION public.guard_profile_role()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  -- auth.uid() is NULL in the SQL editor, for the service role and
  -- inside the signup trigger; those may set any role.
  IF auth.uid() IS NULL OR public.is_admin() THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' AND NEW.role IS DISTINCT FROM 'donor' THEN
    RAISE EXCEPTION 'Only an admin can assign the % role', NEW.role
      USING ERRCODE = '42501';
  END IF;

  IF TG_OP = 'UPDATE' AND NEW.role IS DISTINCT FROM OLD.role THEN
    RAISE EXCEPTION 'Only an admin can change a user''s role'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS guard_profile_role ON public.profiles;
CREATE TRIGGER guard_profile_role
  BEFORE INSERT OR UPDATE OF role ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.guard_profile_role();

-- 4. Donors pledge and withdraw; admins confirm and complete -----
DROP POLICY IF EXISTS "Donors manage own pledges" ON public.request_pledges;
DROP POLICY IF EXISTS "Donors view own pledges" ON public.request_pledges;
DROP POLICY IF EXISTS "Donors create own pledges" ON public.request_pledges;
DROP POLICY IF EXISTS "Donors withdraw own pledges" ON public.request_pledges;

CREATE POLICY "Donors view own pledges" ON public.request_pledges
  FOR SELECT USING (auth.uid() = donor_id);

CREATE POLICY "Donors create own pledges" ON public.request_pledges
  FOR INSERT WITH CHECK (auth.uid() = donor_id AND status = 'willing');

-- A donor can cancel a pledge that is still willing or confirmed,
-- but cannot touch a completed one or set any other status.
CREATE POLICY "Donors withdraw own pledges" ON public.request_pledges
  FOR UPDATE
  USING (auth.uid() = donor_id AND status IN ('willing', 'confirmed'))
  WITH CHECK (auth.uid() = donor_id AND status = 'cancelled');
