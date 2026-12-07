import { supabase } from "../../services/supabaseClient";
import { Badge, Button, Card, PLEDGE_STATUS_TONE } from "../ui";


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
    return (
      <Card className="px-6 py-10 text-center text-sm text-zinc-500">
        No donors have pledged yet. Send an alert to reach donors nearby.
      </Card>
    );
  }

  return (
    <Card className="overflow-hidden">
      <ul className="divide-y divide-zinc-100">
        {pledges.map((p) => {
          const name = p.donor_profiles?.profiles?.full_name ?? "Unknown donor";
          return (
            <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-md bg-blue-100 text-xs font-semibold text-blue-700">
                  {name
                    .split(" ")
                    .filter(Boolean)
                    .slice(0, 2)
                    .map((w) => w[0].toUpperCase())
                    .join("")}
                </span>
                <div>
                  <p className="text-sm font-medium">{name}</p>
                  <p className="text-xs text-zinc-500">
                    <span className="font-semibold text-brand-600">{p.donor_profiles?.blood_group}</span>
                    {" · "}
                    {p.donor_profiles?.profiles?.phone}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Badge tone={PLEDGE_STATUS_TONE[p.status]}>{p.status}</Badge>
                {/* Once the request is fulfilled/cancelled, freeze further
                    pledge actions — no more confirming or completing donors
                    against a request that's already done. */}
                {requestIsOpen && p.status === "willing" && (
                  <Button variant="outline" size="sm" onClick={() => updateStatus(p.id, "confirmed")}>
                    Confirm
                  </Button>
                )}
                {requestIsOpen && p.status === "confirmed" && (
                  <Button variant="secondary" size="sm" onClick={() => updateStatus(p.id, "completed")}>
                    Mark completed
                  </Button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
