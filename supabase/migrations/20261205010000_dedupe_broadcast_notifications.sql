-- ==============================================================
-- One alert per donor per request (run AFTER 20261205000000_fix_admin_rls.sql)
--
-- TODO (YOU): Run this file once against your Supabase project:
-- Dashboard -> SQL Editor -> paste this file -> Run.
-- It is safe to run more than once.
--
-- Why: pressing "Broadcast Alert" twice used to insert a second
-- in-app notification and send a second SMS/email to every donor.
-- The dispatch-broadcast function now inserts notifications with
-- ON CONFLICT DO NOTHING and only texts/emails donors whose row was
-- newly inserted. That needs a unique key on (user_id, request_id).
-- A second broadcast therefore only reaches donors who were not
-- alerted the first time (e.g. they became available or moved
-- into range since).
-- ==============================================================

-- 1. Remove duplicates left by earlier double broadcasts,
--    keeping the oldest notification for each donor and request.
--    If any copy was read, keep the kept one marked as read.
WITH ranked AS (
  SELECT
    id,
    ROW_NUMBER() OVER (PARTITION BY user_id, request_id ORDER BY created_at, id) AS rn,
    BOOL_OR(is_read) OVER (PARTITION BY user_id, request_id) AS any_read
  FROM public.notifications
  WHERE user_id IS NOT NULL AND request_id IS NOT NULL
)
UPDATE public.notifications n
SET is_read = TRUE
FROM ranked r
WHERE n.id = r.id AND r.rn = 1 AND r.any_read AND NOT n.is_read;

DELETE FROM public.notifications n
USING (
  SELECT id,
         ROW_NUMBER() OVER (PARTITION BY user_id, request_id ORDER BY created_at, id) AS rn
  FROM public.notifications
  WHERE user_id IS NOT NULL AND request_id IS NOT NULL
) r
WHERE n.id = r.id AND r.rn > 1;

-- 2. Enforce it from now on.
CREATE UNIQUE INDEX IF NOT EXISTS notifications_user_request_key
  ON public.notifications (user_id, request_id);
