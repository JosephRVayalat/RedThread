-- ==============================================================
-- TODO (YOU): Run this whole file against your Supabase project.
-- Easiest path: Dashboard -> SQL Editor -> paste this file -> Run.
-- (Or via CLI: supabase db push, if you set up the CLI + linked project.)
-- ==============================================================

-- 1. Enable PostGIS extension
CREATE EXTENSION IF NOT EXISTS postgis;

-- 2. Custom Enum Types
CREATE TYPE user_role AS ENUM ('admin', 'donor');
CREATE TYPE blood_type AS ENUM ('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-');
CREATE TYPE request_urgency AS ENUM ('normal', 'urgent');
CREATE TYPE request_status AS ENUM ('open', 'fulfilled', 'cancelled');
CREATE TYPE pledge_status AS ENUM ('willing', 'confirmed', 'completed', 'cancelled');

-- 3. Profiles Table
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT NOT NULL,
  role user_role DEFAULT 'donor',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. Donor Profiles Table (Spatial GEOGRAPHY)
CREATE TABLE public.donor_profiles (
  id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  blood_group blood_type NOT NULL,
  is_available BOOLEAN DEFAULT true,
  location GEOGRAPHY(Point, 4326) NOT NULL,
  formatted_address TEXT NOT NULL,
  last_donated_at DATE,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_donor_location ON public.donor_profiles USING GIST (location);

-- 5. Blood Requests Table
CREATE TABLE public.blood_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_by UUID REFERENCES public.profiles(id),
  hospital_name TEXT NOT NULL,
  hospital_location GEOGRAPHY(Point, 4326) NOT NULL,
  hospital_address TEXT NOT NULL,
  blood_group blood_type NOT NULL,
  units_required INT NOT NULL CHECK (units_required > 0),
  units_fulfilled INT DEFAULT 0,
  urgency request_urgency DEFAULT 'normal',
  radius_km NUMERIC(5,2) DEFAULT 25.00,
  required_date TIMESTAMPTZ NOT NULL,
  status request_status DEFAULT 'open',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_hospital_location ON public.blood_requests USING GIST (hospital_location);

-- 6. Request Pledges Table
CREATE TABLE public.request_pledges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id UUID REFERENCES public.blood_requests(id) ON DELETE CASCADE,
  donor_id UUID REFERENCES public.donor_profiles(id) ON DELETE CASCADE,
  status pledge_status DEFAULT 'willing',
  pledged_at TIMESTAMPTZ DEFAULT NOW(),
  CONSTRAINT unique_donor_request UNIQUE (request_id, donor_id)
);

-- 7. Notifications Table
CREATE TABLE public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  request_id UUID REFERENCES public.blood_requests(id) ON DELETE CASCADE,
  message TEXT NOT NULL,
  is_read BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 8. Universal Compatibility Function
CREATE OR REPLACE FUNCTION public.get_compatible_donors(requested_group blood_type)
RETURNS TABLE (compatible_group blood_type) AS $$
BEGIN
  RETURN QUERY
  SELECT unnest(
    CASE requested_group
      WHEN 'A+'  THEN ARRAY['A+', 'A-', 'O+', 'O-']::blood_type[]
      WHEN 'A-'  THEN ARRAY['A-', 'O-']::blood_type[]
      WHEN 'B+'  THEN ARRAY['B+', 'B-', 'O+', 'O-']::blood_type[]
      WHEN 'B-'  THEN ARRAY['B-', 'O-']::blood_type[]
      WHEN 'AB+' THEN ARRAY['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']::blood_type[]
      WHEN 'AB-' THEN ARRAY['AB-', 'A-', 'B-', 'O-']::blood_type[]
      WHEN 'O+'  THEN ARRAY['O+', 'O-']::blood_type[]
      WHEN 'O-'  THEN ARRAY['O-']::blood_type[]
    END
  );
END;
$$ LANGUAGE plpgsql STABLE;

-- 9. Dynamic Spatial Donor Search
CREATE OR REPLACE FUNCTION public.get_eligible_donors_for_request(p_request_id UUID)
RETURNS TABLE (donor_id UUID, distance_km NUMERIC, phone TEXT, email TEXT) AS $$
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
    AND d.blood_group IN (SELECT compatible_group FROM public.get_compatible_donors(v_group))
    AND ST_DWithin(d.location, v_hospital, v_radius_meters)
  ORDER BY distance_km ASC;
END;
$$ LANGUAGE plpgsql STABLE;

-- 10. Spatial Query for Donor Dashboard (Eligible Requests Near Me)
CREATE OR REPLACE FUNCTION public.get_eligible_requests_for_donor(
  p_donor_id UUID,
  p_lat NUMERIC,
  p_lng NUMERIC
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
) AS $$
DECLARE
  v_donor_location GEOGRAPHY;
  v_donor_group blood_type;
BEGIN
  v_donor_location := ST_SetSRID(ST_MakePoint(p_lng, p_lat), 4326)::geography;

  SELECT blood_group INTO v_donor_group
  FROM public.donor_profiles WHERE id = p_donor_id;

  RETURN QUERY
  SELECT
    r.id AS request_id,
    r.hospital_name,
    r.hospital_address,
    r.blood_group,
    r.units_required,
    r.units_fulfilled,
    r.urgency,
    r.required_date,
    ROUND((ST_Distance(r.hospital_location, v_donor_location) / 1000)::numeric, 2) AS distance_km
  FROM public.blood_requests r
  WHERE r.status = 'open'
    AND v_donor_group IN (SELECT compatible_group FROM public.get_compatible_donors(r.blood_group))
    AND ST_DWithin(r.hospital_location, v_donor_location, (r.radius_km * 1000))
  ORDER BY r.urgency DESC, distance_km ASC;
END;
$$ LANGUAGE plpgsql STABLE;

-- 11. Auto-create a public.profiles row whenever a new auth.users row
-- appears, reading full_name/phone out of the signUp() metadata payload
-- sent from AuthContext.jsx. This avoids a client-side insert failing
-- under RLS when "Confirm email" is enabled (see AuthContext.jsx comment).
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, phone, email, role)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
    COALESCE(NEW.raw_user_meta_data->>'phone', ''),
    NEW.email,
    'donor' -- TODO (YOU): promote a user to 'admin' manually afterwards,
            -- e.g. UPDATE public.profiles SET role = 'admin' WHERE email = '...';
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 12. Security & Row Level Security (RLS)
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.donor_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blood_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.request_pledges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- Profiles: Users manage own profile; Admins view all
CREATE POLICY "Users read/write own profile" ON public.profiles
  FOR ALL USING (auth.uid() = id);
CREATE POLICY "Admins read all profiles" ON public.profiles
  FOR SELECT USING ((SELECT role FROM public.profiles WHERE id = auth.uid()) = 'admin');

-- Donor Profiles: Donors update own status/location; Admins read all
CREATE POLICY "Donors manage own profile" ON public.donor_profiles
  FOR ALL USING (auth.uid() = id);
CREATE POLICY "Admins read all donor profiles" ON public.donor_profiles
  FOR SELECT USING ((SELECT role FROM public.profiles WHERE id = auth.uid()) = 'admin');

-- Blood Requests: Admins have full access; Donors can view open requests
CREATE POLICY "Admins manage requests" ON public.blood_requests
  FOR ALL USING ((SELECT role FROM public.profiles WHERE id = auth.uid()) = 'admin');
CREATE POLICY "Donors view requests" ON public.blood_requests
  FOR SELECT USING (status = 'open');

-- Pledges: Donors insert/update own pledges; Admins manage all
CREATE POLICY "Donors manage own pledges" ON public.request_pledges
  FOR ALL USING (auth.uid() = donor_id);
CREATE POLICY "Admins manage all pledges" ON public.request_pledges
  FOR ALL USING ((SELECT role FROM public.profiles WHERE id = auth.uid()) = 'admin');

-- Notifications: Users manage own notifications
CREATE POLICY "Users view own notifications" ON public.notifications
  FOR ALL USING (auth.uid() = user_id);

-- ==============================================================
-- TODO (YOU): Realtime replication is off by default. Either run:
--   ALTER PUBLICATION supabase_realtime ADD TABLE
--     public.blood_requests, public.request_pledges, public.notifications;
-- or enable it per-table in Dashboard -> Database -> Replication.
-- ==============================================================
