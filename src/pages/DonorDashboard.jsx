import { useEffect, useState } from "react";
import { supabase } from "../services/supabaseClient";
import { useAuth } from "../context/AuthContext";
import { useDonorLocation } from "../hooks/useDonorLocation";
import AvailabilitySwitch from "../components/donor/AvailabilitySwitch";
import RequestCard from "../components/donor/RequestCard";
import { CalendarDays, Check, Droplet, MapPin } from "lucide-react";
import { Card, Segmented, StatCard } from "../components/ui";

export default function DonorDashboard() {
  const { user, profile } = useAuth();
  const { coords, locate, locating, error: locError } = useDonorLocation();
  const [donorProfile, setDonorProfile] = useState(null);
  const [requests, setRequests] = useState([]);
  const [pledgedIds, setPledgedIds] = useState(new Set());
  const [loading, setLoading] = useState(true);
  const [urgentOnly, setUrgentOnly] = useState(false);

  // Load the donor's own profile (for the availability switch + fallback location)
  useEffect(() => {
    if (!user) return;
    supabase
      .from("donor_profiles")
      .select("*")
      .eq("id", user.id)
      .single()
      .then(({ data }) => setDonorProfile(data));
  }, [user]);

  // Ask for live geolocation on mount so the feed is distance-sorted
  useEffect(() => {
    locate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!user || !coords) return;
    loadRequests();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, coords]);

  async function loadRequests() {
    setLoading(true);
    const { data, error } = await supabase.rpc("get_eligible_requests_for_donor", {
      p_donor_id: user.id,
      p_lat: coords.lat,
      p_lng: coords.lng,
    });
    if (error) console.error(error.message);
    setRequests(data ?? []);

    const { data: myPledges } = await supabase
      .from("request_pledges")
      .select("request_id")
      .eq("donor_id", user.id);
    setPledgedIds(new Set((myPledges ?? []).map((p) => p.request_id)));
    setLoading(false);
  }

  const firstName = profile?.full_name?.split(" ")[0];
  const shown = urgentOnly ? requests.filter((r) => r.urgency === "urgent") : requests;
  const lastDonated = donorProfile?.last_donated_at
    ? new Date(donorProfile.last_donated_at).toLocaleDateString(undefined, {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : null;

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="text-[28px] font-semibold">{firstName ? `Hello, ${firstName}` : "Your dashboard"}</h1>
          <p className="text-sm text-zinc-500">
            {loading || locating
              ? "Finding requests near you…"
              : `${requests.length} open ${requests.length === 1 ? "request matches" : "requests match"} your blood group nearby.`}
          </p>
        </div>
        {coords && (
          <span className="flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1.5 text-[13px] font-medium text-blue-700">
            <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
            Using your current location
          </span>
        )}
      </div>

      {locError && (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          Couldn't get your location ({locError}). Enable location access to see nearby requests.
        </p>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {donorProfile ? (
          <AvailabilitySwitch
            donorId={user.id}
            isAvailable={donorProfile.is_available}
            onChange={(v) => setDonorProfile((p) => ({ ...p, is_available: v }))}
          />
        ) : (
          <Card className="h-[106px] animate-pulse bg-zinc-100" />
        )}
        <StatCard
          icon={CalendarDays}
          label="Last donation"
          value={lastDonated ?? "Not recorded"}
          valueClassName="font-body text-base"
          hint={lastDonated ? "From your donor profile" : "It will show here after your next donation"}
        />
        <StatCard
          icon={Check}
          label="Your pledges"
          value={`${pledgedIds.size} active`}
          valueClassName="font-body text-base"
          hint="The hospital will contact you"
        />
      </div>

      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">Requests near you</h2>
          <Segmented
            value={urgentOnly ? "urgent" : "all"}
            onChange={(v) => setUrgentOnly(v === "urgent")}
            options={[
              { value: "all", label: "All" },
              { value: "urgent", label: "Urgent only" },
            ]}
          />
        </div>

        {loading || locating ? (
          <div className="flex flex-col gap-3">
            {[0, 1, 2].map((i) => (
              <Card key={i} className="h-[116px] animate-pulse bg-zinc-100" />
            ))}
          </div>
        ) : shown.length === 0 ? (
          <Card className="flex flex-col items-center gap-2 px-6 py-12 text-center">
            <Droplet className="h-6 w-6 text-blue-600" aria-hidden="true" />
            <p className="font-medium">No {urgentOnly ? "urgent " : ""}requests near you right now</p>
            <p className="text-sm text-zinc-500">We'll alert you as soon as a hospital nearby needs your blood group.</p>
          </Card>
        ) : (
          <div className="flex flex-col gap-3">
            {shown.map((r) => (
              <RequestCard
                key={r.request_id}
                request={r}
                alreadyPledged={pledgedIds.has(r.request_id)}
                onPledged={(id) => setPledgedIds((prev) => new Set(prev).add(id))}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
