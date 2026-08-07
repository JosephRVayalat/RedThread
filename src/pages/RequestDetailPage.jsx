import { useParams } from "react-router-dom";
import { useRealtimeRequest } from "../hooks/useRealtimeRequest";
import { useAuth } from "../context/AuthContext";
import { supabase } from "../services/supabaseClient";
import DonorPledgeList from "../components/admin/DonorPledgeList";
import BroadcastButton from "../components/admin/BroadcastButton";

export default function RequestDetailPage() {
  const { id } = useParams();
  const { isAdmin } = useAuth();
  const { request, pledges, loading, refresh } = useRealtimeRequest(id);

  if (loading) return <p className="p-6 text-gray-400">Loading…</p>;
  if (!request) return <p className="p-6 text-urgent">Request not found.</p>;

  const progressPct = Math.min(
    100,
    Math.round((request.units_fulfilled / request.units_required) * 100)
  );
  const isUrgent = request.urgency === "urgent";

  async function updateStatus(status) {
    await supabase.from("blood_requests").update({ status }).eq("id", id);
    refresh();
  }

  return (
    <div className="max-w-2xl mx-auto px-4 py-6 flex flex-col gap-5">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="font-display font-bold text-2xl">{request.hospital_name}</h1>
          <p className="text-sm text-gray-500">{request.hospital_address}</p>
        </div>
        <span
          className={`text-xs font-semibold px-2 py-1 rounded-full h-fit ${
            isUrgent ? "bg-urgent-bg text-urgent animate-pulse" : "bg-normal-bg text-normal"
          }`}
        >
          {request.urgency.toUpperCase()}
        </span>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 p-4">
        <div className="flex justify-between text-sm mb-1">
          <span className="font-semibold text-brand-600">{request.blood_group}</span>
          <span className="text-gray-500">
            {request.units_fulfilled}/{request.units_required} units · status: {request.status}
          </span>
        </div>
        <div className="w-full bg-gray-100 rounded-full h-2.5">
          <div
            className="bg-brand-600 h-2.5 rounded-full transition-all"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {isAdmin && (
        <div className="flex flex-col gap-4">
          {/* Broadcast + status actions only make sense while the
              request is still open — freeze them once it's fulfilled
              or cancelled so nothing more can be done against it. */}
          {request.status === "open" ? (
            <div className="flex items-center gap-3">
              <BroadcastButton requestId={id} />
              <button
                onClick={() => updateStatus("fulfilled")}
                className="text-sm font-semibold text-green-600 hover:underline"
              >
                Mark fulfilled
              </button>
              <button
                onClick={() => updateStatus("cancelled")}
                className="text-sm font-semibold text-gray-500 hover:underline"
              >
                Cancel request
              </button>
            </div>
          ) : (
            <p className="text-sm text-gray-500">
              This request is {request.status} — no further action needed.
            </p>
          )}

          <div>
            <h2 className="font-display font-semibold text-lg mb-2">Donor pledges</h2>
            <DonorPledgeList pledges={pledges} request={request} onUpdated={refresh} />
          </div>
        </div>
      )}
    </div>
  );
}
