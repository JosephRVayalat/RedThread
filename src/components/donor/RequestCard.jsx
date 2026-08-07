import { useState } from "react";
import { MapPin, Clock } from "lucide-react";
import { supabase } from "../../services/supabaseClient";
import { useAuth } from "../../context/AuthContext";

export default function RequestCard({ request, alreadyPledged, onPledged }) {
  const { user } = useAuth();
  const [submitting, setSubmitting] = useState(false);
  const isUrgent = request.urgency === "urgent";

  async function pledge() {
    setSubmitting(true);
    const { error } = await supabase.from("request_pledges").insert({
      request_id: request.request_id,
      donor_id: user.id,
      status: "willing",
    });
    setSubmitting(false);
    if (error) {
      console.error(error.message);
      return;
    }
    onPledged?.(request.request_id);
  }

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-4 flex flex-col gap-3">
      <div className="flex items-start justify-between">
        <div>
          <h3 className="font-display font-semibold text-gray-900">{request.hospital_name}</h3>
          <p className="text-sm text-gray-500 flex items-center gap-1 mt-0.5">
            <MapPin className="w-3.5 h-3.5" />
            {request.hospital_address} · {request.distance_km} km away
          </p>
        </div>
        <span
          className={`text-xs font-semibold px-2 py-1 rounded-full ${
            isUrgent
              ? "bg-urgent-bg text-urgent animate-pulse"
              : "bg-normal-bg text-normal"
          }`}
        >
          {isUrgent ? "URGENT" : "NORMAL"}
        </span>
      </div>

      <div className="flex items-center gap-4 text-sm text-gray-600">
        <span className="font-semibold text-brand-600">{request.blood_group}</span>
        <span>
          {request.units_fulfilled}/{request.units_required} units fulfilled
        </span>
        <span className="flex items-center gap-1">
          <Clock className="w-3.5 h-3.5" />
          Needed by {new Date(request.required_date).toLocaleDateString()}
        </span>
      </div>

      <button
        onClick={pledge}
        disabled={submitting || alreadyPledged}
        className="mt-1 self-start px-4 py-2 rounded-lg text-sm font-semibold bg-brand-600 text-white hover:bg-brand-700 disabled:bg-gray-300 disabled:cursor-not-allowed"
      >
        {alreadyPledged ? "You've pledged" : submitting ? "Submitting…" : "I'm Willing to Donate"}
      </button>
    </div>
  );
}
