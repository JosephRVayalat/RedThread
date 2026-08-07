import { useEffect, useState } from "react";
import { supabase } from "../services/supabaseClient";
import { useAuth } from "../context/AuthContext";
import { useDonorLocation } from "../hooks/useDonorLocation";
import AvailabilitySwitch from "../components/donor/AvailabilitySwitch";
import RequestCard from "../components/donor/RequestCard";

export default function DonorDashboard() {
  const { user } = useAuth();
  const { coords, locate, locating, error: locError } = useDonorLocation();
  const [donorProfile, setDonorProfile] = useState(null);
  const [requests, setRequests] = useState([]);
  const [pledgedIds, setPledgedIds] = useState(new Set());
  const [loading, setLoading] = useState(true);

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

  return (
    <div className="max-w-3xl mx-auto px-4 py-6 flex flex-col gap-5">
      <h1 className="font-display font-bold text-2xl">Your Dashboard</h1>

      {donorProfile && (
        <AvailabilitySwitch
          donorId={user.id}
          isAvailable={donorProfile.is_available}
          onChange={(v) => setDonorProfile((p) => ({ ...p, is_available: v }))}
        />
      )}

      {locError && (
        <p className="text-sm text-urgent">
          Couldn't get your location ({locError}). Enable location access to see nearby requests.
        </p>
      )}

      <div>
        <h2 className="font-display font-semibold text-lg mb-3">Requests near you</h2>
        {loading || locating ? (
          <p className="text-sm text-gray-400">Loading eligible requests…</p>
        ) : requests.length === 0 ? (
          <p className="text-sm text-gray-400">No open requests match your blood group nearby right now.</p>
        ) : (
          <div className="flex flex-col gap-3">
            {requests.map((r) => (
              <RequestCard
                key={r.request_id}
                request={r}
                alreadyPledged={pledgedIds.has(r.request_id)}
                onPledged={(id) => setPledgedIds((prev) => new Set(prev).add(id))}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
