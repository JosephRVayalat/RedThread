import { useEffect, useState, useCallback } from "react";
import { supabase } from "../services/supabaseClient";

/**
 * Loads a single blood_requests row plus its pledges, and keeps both
 * in sync in real time via Supabase Realtime.
 *
 * TODO (YOU): Realtime is off by default per-table in Supabase.
 * In the Dashboard, go to Database -> Replication and enable
 * replication for `blood_requests` and `request_pledges`
 * (or run: ALTER PUBLICATION supabase_realtime ADD TABLE public.blood_requests, public.request_pledges;)
 */
export function useRealtimeRequest(requestId) {
  const [request, setRequest] = useState(null);
  const [pledges, setPledges] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadAll = useCallback(async () => {
    const [{ data: reqData, error: reqErr }, { data: pledgeData, error: pledgeErr }] =
      await Promise.all([
        supabase.from("blood_requests").select("*").eq("id", requestId).single(),
        supabase
          .from("request_pledges")
          .select("*, donor_profiles(blood_group, profiles(full_name, phone))")
          .eq("request_id", requestId),
      ]);

    if (reqErr) setError(reqErr);
    else setRequest(reqData);

    if (pledgeErr) setError(pledgeErr);
    else setPledges(pledgeData ?? []);

    setLoading(false);
  }, [requestId]);

  useEffect(() => {
    if (!requestId) return;
    loadAll();

    const channel = supabase
      .channel(`request-status-${requestId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "blood_requests",
          filter: `id=eq.${requestId}`,
        },
        (payload) => setRequest(payload.new)
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "request_pledges",
          filter: `request_id=eq.${requestId}`,
        },
        () => {
          // A pledge changed — re-fetch pledges with their joined donor info,
          // since the realtime payload alone doesn't include the join.
          loadAll();
        }
      )
      .subscribe();

    return () => supabase.removeChannel(channel);
  }, [requestId, loadAll]);

  return { request, pledges, loading, error, refresh: loadAll };
}
