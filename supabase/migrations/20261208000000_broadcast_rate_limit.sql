-- ==============================================================
-- Rate limit: each admin can send at most N broadcasts per hour
-- (run AFTER 20261205010000_dedupe_broadcast_notifications.sql)
--
-- TODO (YOU): Run this file once against your Supabase project:
-- Dashboard -> SQL Editor -> paste this file -> Run.
-- It is safe to run more than once.
--
-- Why: every broadcast can send SMS and email, which cost money
-- (Twilio, Resend). If an admin account is misused, or someone
-- keeps clicking, this stops a flood of messages.
--
-- How: every broadcast is written to broadcast_log. Before sending,
-- the dispatch-broadcast Edge Function calls claim_broadcast_slot(),
-- which counts that admin's broadcasts in the last hour. Under the
-- limit, it logs a new row and says "allowed". At the limit, it
-- says "not allowed" and how many seconds until a slot frees up.
-- The limit itself (default 10) is set in the Edge Function.
-- ==============================================================

-- 1. One row per broadcast.
CREATE TABLE IF NOT EXISTS public.broadcast_log (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  admin_id    UUID NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  request_id  UUID REFERENCES public.blood_requests (id) ON DELETE SET NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS broadcast_log_admin_time_idx
  ON public.broadcast_log (admin_id, created_at DESC);

-- Only the Edge Function (service role, which bypasses RLS) writes
-- here. Admins may read it, e.g. to see who broadcast what.
ALTER TABLE public.broadcast_log ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins can read broadcast log" ON public.broadcast_log;
CREATE POLICY "Admins can read broadcast log"
  ON public.broadcast_log FOR SELECT
  USING (public.is_admin());

-- 2. Check-and-record in one step.
--    The advisory lock makes two clicks at the same moment wait for
--    each other, so they can't both slip under the limit.
CREATE OR REPLACE FUNCTION public.claim_broadcast_slot(
  p_admin_id   UUID,
  p_request_id UUID,
  p_limit      INT DEFAULT 10,
  p_window     INTERVAL DEFAULT INTERVAL '1 hour'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_count  INT;
  v_oldest TIMESTAMPTZ;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('broadcast:' || p_admin_id::text));

  SELECT COUNT(*), MIN(created_at)
    INTO v_count, v_oldest
    FROM public.broadcast_log
   WHERE admin_id = p_admin_id
     AND created_at > NOW() - p_window;

  IF v_count >= p_limit THEN
    RETURN jsonb_build_object(
      'allowed', FALSE,
      'used', v_count,
      'limit', p_limit,
      'retry_after_seconds',
        GREATEST(1, CEIL(EXTRACT(EPOCH FROM (v_oldest + p_window - NOW())))::INT)
    );
  END IF;

  INSERT INTO public.broadcast_log (admin_id, request_id)
  VALUES (p_admin_id, p_request_id);

  RETURN jsonb_build_object(
    'allowed', TRUE,
    'used', v_count + 1,
    'limit', p_limit,
    'retry_after_seconds', 0
  );
END;
$$;

-- Only the Edge Function (service role) may call it.
REVOKE ALL ON FUNCTION public.claim_broadcast_slot(UUID, UUID, INT, INTERVAL) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.claim_broadcast_slot(UUID, UUID, INT, INTERVAL) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_broadcast_slot(UUID, UUID, INT, INTERVAL) TO service_role;

-- 3. Housekeeping (optional): only the last hour matters for the
--    limit; older rows are just history. To keep the table small,
--    run this now and then:
--    DELETE FROM public.broadcast_log WHERE created_at < NOW() - INTERVAL '30 days';
