import { supabase } from "../../services/supabaseClient";

const STATUS_STYLES = {
  willing: "bg-yellow-100 text-yellow-700",
  confirmed: "bg-blue-100 text-blue-700",
  completed: "bg-green-100 text-green-700",
  cancelled: "bg-gray-100 text-gray-500",
};

export default function DonorPledgeList({ pledges, request, onUpdated }) {
  const requestIsOpen = request?.status === "open";

  async function updateStatus(pledgeId, status) {
    const { error } = await supabase
      .from("request_pledges")
      .update({ status })
      .eq("id", pledgeId);
    if (error) {
      console.error(error.message);
      return;
    }

    // Completing a pledge means one more unit was actually donated —
    // bump units_fulfilled on the parent request, and auto-close the
    // request once enough units have come in.
    if (status === "completed" && request) {
      const newFulfilled = Math.min(request.units_fulfilled + 1, request.units_required);
      const newStatus = newFulfilled >= request.units_required ? "fulfilled" : request.status;
      const { error: reqError } = await supabase
        .from("blood_requests")
        .update({ units_fulfilled: newFulfilled, status: newStatus })
        .eq("id", request.id);
      if (reqError) console.error(reqError.message);
    }

    onUpdated?.();
  }

  if (pledges.length === 0) {
    return <p className="text-sm text-gray-400">No donors have pledged yet.</p>;
  }

  return (
    <div className="flex flex-col gap-2">
      {pledges.map((p) => (
        <div
          key={p.id}
          className="flex items-center justify-between bg-white border border-gray-200 rounded-lg px-3 py-2"
        >
          <div>
            <p className="text-sm font-medium">{p.donor_profiles?.profiles?.full_name ?? "Unknown donor"}</p>
            <p className="text-xs text-gray-500">
              {p.donor_profiles?.blood_group} · {p.donor_profiles?.profiles?.phone}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className={`text-xs font-semibold px-2 py-1 rounded-full ${STATUS_STYLES[p.status]}`}>
              {p.status}
            </span>
            {/* Once the request is fulfilled/cancelled, freeze further
                pledge actions — no more confirming or completing donors
                against a request that's already done. */}
            {requestIsOpen && p.status === "willing" && (
              <button
                onClick={() => updateStatus(p.id, "confirmed")}
                className="text-xs font-semibold text-brand-600 hover:underline"
              >
                Confirm
              </button>
            )}
            {requestIsOpen && p.status === "confirmed" && (
              <button
                onClick={() => updateStatus(p.id, "completed")}
                className="text-xs font-semibold text-green-600 hover:underline"
              >
                Mark completed
              </button>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
