import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Crosshair, Droplet, Home, MapPinOff, RefreshCw, UserRound } from "lucide-react";
import { supabase } from "../services/supabaseClient";
import { useAuth } from "../context/AuthContext";
import { useDonorLocation } from "../hooks/useDonorLocation";
import { useMyPledges } from "../hooks/useMyPledges";
import DonorStatusCard from "../components/donor/DonorStatusCard";
import RequestCard from "../components/donor/RequestCard";
import UpcomingPledges from "../components/donor/UpcomingPledges";
import { Button, EmptyState, Segmented, Skeleton, useToast } from "../components/ui";

export default function DonorDashboard() {
  const { profile, donorProfile } = useAuth();
  const toast = useToast();
  const { coords, locate, locating, error: locError } = useDonorLocation();
  const { byRequest, active, busy, pledge, withdraw } = useMyPledges();
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("all");

  // Saved address by default; the device location only when asked.
  const loadRequests = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase.rpc("get_requests_near_me", {
      p_lat: coords?.lat ?? null,
      p_lng: coords?.lng ?? null,
    });
    if (error) toast.error("Couldn't load requests", error.message);
    setRequests((data ?? []).map((r) => ({ ...r, id: r.request_id })));
    setLoading(false);
  }, [coords, toast]);

  useEffect(() => {
    if (donorProfile) loadRequests();
  }, [donorProfile?.id, loadRequests]); // eslint-disable-line react-hooks/exhaustive-deps

  // New or changed requests appear without a refresh.
  useEffect(() => {
    if (!donorProfile) return;
    const channel = supabase
      .channel("donor-feed")
      .on("postgres_changes", { event: "*", schema: "public", table: "blood_requests" }, () => loadRequests())
      .subscribe();
    return () => supabase.removeChannel(channel);
  }, [donorProfile, loadRequests]);

  const firstName = profile?.full_name?.split(" ")[0];

  if (!donorProfile) {
    return (
      <Page>
        <h1 className="text-[28px] font-semibold">{firstName ? `Welcome, ${firstName}` : "Welcome"}</h1>
        <EmptyState
          icon={UserRound}
          title="Finish your donor profile"
          action={
            <Link to="/profile">
              <Button>Add blood group and location</Button>
            </Link>
          }
        >
          Add your blood group and where you live, and we'll show you requests nearby that you can help with.
        </EmptyState>
      </Page>
    );
  }

  const urgentCount = requests.filter((r) => r.urgency === "urgent").length;
  const shown = filter === "urgent" ? requests.filter((r) => r.urgency === "urgent") : requests;

  return (
    <Page>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="text-[28px] font-semibold">{firstName ? `Hello, ${firstName}` : "Your dashboard"}</h1>
          <p className="text-sm text-zinc-500">
            {loading
              ? "Finding requests near you…"
              : requests.length === 0
                ? "No one nearby needs your blood group right now."
                : `${requests.length} open ${requests.length === 1 ? "request matches" : "requests match"} your blood group nearby.`}
          </p>
        </div>
      </div>

      <DonorStatusCard key={donorProfile.updated_at} donor={donorProfile} />

      <UpcomingPledges pledges={active} onWithdraw={withdraw} busy={busy} />

      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-col gap-0.5">
            <h2 className="text-lg font-semibold">Requests near you</h2>
            <span className="flex items-center gap-1.5 text-[13px] text-zinc-500">
              {coords ? (
                <>
                  <Crosshair className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" />
                  Near your current location
                </>
              ) : (
                <>
                  <Home className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" />
                  Near your saved address
                </>
              )}
              <button
                type="button"
                onClick={coords ? loadRequests : locate}
                disabled={locating || loading}
                className="ml-1 font-medium text-blue-700 hover:underline disabled:opacity-60"
              >
                {locating ? "Locating…" : coords ? "Refresh" : "Use current location"}
              </button>
            </span>
            {locError && (
              <span className="flex items-center gap-1.5 text-[13px] text-amber-700">
                <MapPinOff className="h-3.5 w-3.5" aria-hidden="true" />
                Couldn't get your location, so we're using your saved address.
              </span>
            )}
          </div>
          <Segmented
            value={filter}
            onChange={setFilter}
            options={[
              { value: "all", label: `All (${requests.length})` },
              { value: "urgent", label: `Urgent (${urgentCount})` },
            ]}
          />
        </div>

        {loading ? (
          <div className="flex flex-col gap-3">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-[116px]" />
            ))}
          </div>
        ) : shown.length === 0 ? (
          <EmptyState
            icon={Droplet}
            title={`No ${filter === "urgent" ? "urgent " : ""}requests near you right now`}
            action={
              <Button variant="outline" onClick={loadRequests}>
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                Check again
              </Button>
            }
          >
            {donorProfile.is_available
              ? "We'll alert you as soon as a hospital nearby needs your blood group."
              : "Your alerts are paused. Turn them on above to hear about new requests."}
          </EmptyState>
        ) : (
          <div className="flex flex-col gap-3">
            {shown.map((r) => (
              <RequestCard
                key={r.id}
                request={r}
                pledge={byRequest.get(r.id)}
                lastDonatedAt={donorProfile.last_donated_at}
                busy={busy === r.id}
                onPledge={pledge}
                onWithdraw={withdraw}
              />
            ))}
          </div>
        )}
      </section>
    </Page>
  );
}

function Page({ children }) {
  return <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-6 sm:py-8">{children}</div>;
}
