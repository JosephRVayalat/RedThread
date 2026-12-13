import { useCallback, useEffect, useState } from "react";
import { supabase } from "../services/supabaseClient";

const REQUEST_COLUMNS = "*, hospital_lat, hospital_lng";
const PLEDGE_COLUMNS =
  "*, donor_profiles(blood_group, last_donated_at, profiles(full_name, phone, email))";

/**
 * One blood request (with its pledges when `withPledges`), kept live
 * through Supabase Realtime. Donors only see their own pledge rows
 * (row level security), admins see all of them.
 */
export function useRealtimeRequest(requestId, { withPledges = true } = {}) {
  const [request, setRequest] = useState(null);
  const [pledges, setPledges] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadAll = useCallback(async () => {
    const [reqRes, pledgeRes] = await Promise.all([
      supabase.from("blood_requests").select(REQUEST_COLUMNS).eq("id", requestId).maybeSingle(),
      withPledges
        ? supabase
            .from("request_pledges")
            .select(PLEDGE_COLUMNS)
            .eq("request_id", requestId)
            .order("pledged_at", { ascending: true })
        : Promise.resolve({ data: [] }),
    ]);
    setError(reqRes.error ?? pledgeRes.error ?? null);
    if (!reqRes.error) setRequest(reqRes.data);
    if (!pledgeRes.error) setPledges(pledgeRes.data ?? []);
    setLoading(false);
  }, [requestId, withPledges]);

  useEffect(() => {
    if (!requestId) return;
    setLoading(true);
    loadAll();

    const channel = supabase
      .channel(`request-${requestId}`)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "blood_requests", filter: `id=eq.${requestId}` },
        // The payload has the table's columns only; keep the computed ones.
        (payload) => setRequest((prev) => ({ ...prev, ...payload.new }))
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "request_pledges", filter: `request_id=eq.${requestId}` },
        // The payload has no joined donor info, so re-fetch.
        () => loadAll()
      )
      .subscribe();

    return () => supabase.removeChannel(channel);
  }, [requestId, loadAll]);

  return { request, pledges, loading, error, refresh: loadAll };
}
