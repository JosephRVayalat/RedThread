import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "../services/supabaseClient";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../components/ui";

const SELECT =
  "id, status, pledged_at, completed_at, request_id, " +
  "blood_requests(id, hospital_name, hospital_address, blood_group, required_date, status, urgency)";

/**
 * The signed-in donor's pledges, kept live, with pledge / withdraw
 * actions that report back through toasts.
 */
export function useMyPledges() {
  const { user, refreshProfile } = useAuth();
  const toast = useToast();
  const [pledges, setPledges] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(null); // request id being changed

  const load = useCallback(async () => {
    if (!user) return;
    const { data, error } = await supabase
      .from("request_pledges")
      .select(SELECT)
      .eq("donor_id", user.id)
      .order("pledged_at", { ascending: false });
    if (error) toast.error("Couldn't load your pledges", error.message);
    setPledges(data ?? []);
    setLoading(false);
  }, [user, toast]);

  useEffect(() => {
    if (!user) return;
    load();
    const channel = supabase
      .channel(`my-pledges-${user.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "request_pledges", filter: `donor_id=eq.${user.id}` },
        (payload) => {
          load();
          // A completed donation changes last_donated_at and the count.
          if (payload.new?.status === "completed") refreshProfile();
        }
      )
      .subscribe();
    return () => supabase.removeChannel(channel);
  }, [user, load, refreshProfile]);

  const byRequest = useMemo(() => {
    const map = new Map();
    for (const p of pledges) map.set(p.request_id, p);
    return map;
  }, [pledges]);

  const pledge = useCallback(
    async (request) => {
      setBusy(request.id);
      const { error } = await supabase.rpc("pledge_to_request", { p_request_id: request.id });
      setBusy(null);
      if (error) {
        toast.error("Couldn't pledge", error.message);
        return false;
      }
      toast.success("Thank you for pledging", `${request.hospital_name} will contact you to arrange the donation.`);
      await load();
      return true;
    },
    [toast, load]
  );

  const withdraw = useCallback(
    async (pledgeRow) => {
      setBusy(pledgeRow.request_id);
      const { error } = await supabase
        .from("request_pledges")
        .update({ status: "cancelled" })
        .eq("id", pledgeRow.id);
      setBusy(null);
      if (error) {
        toast.error("Couldn't withdraw your pledge", error.message);
        return false;
      }
      toast.info("Pledge withdrawn", "The hospital can see you're no longer coming.");
      await load();
      return true;
    },
    [toast, load]
  );

  const active = pledges.filter((p) => p.status === "willing" || p.status === "confirmed");
  const completed = pledges.filter((p) => p.status === "completed");

  return { pledges, active, completed, byRequest, loading, busy, pledge, withdraw, reload: load };
}
