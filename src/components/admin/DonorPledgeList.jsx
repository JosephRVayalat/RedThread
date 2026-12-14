import { useState } from "react";
import { Mail, Phone } from "lucide-react";
import { supabase } from "../../services/supabaseClient";
import { formatDate, initials, relativeTime } from "../../lib/format";
import { Badge, Button, Card, PLEDGE_STATUS_TONE, cn, useToast } from "../ui";

const ORDER = { confirmed: 0, willing: 1, completed: 2, cancelled: 3 };
const LABEL = { willing: "Pledged", confirmed: "Confirmed", completed: "Donated", cancelled: "Withdrawn" };

// Pledges for one request. Admins confirm a donor, then mark the
// donation done; the database counts the unit and closes the request
// when it has enough (record_completed_donation trigger).
export default function DonorPledgeList({ pledges, request, onUpdated }) {
  const toast = useToast();
  const [busy, setBusy] = useState(null);
  const requestIsOpen = request?.status === "open";

  async function updateStatus(pledge, status, message) {
    setBusy(pledge.id);
    const { error } = await supabase.from("request_pledges").update({ status }).eq("id", pledge.id);
    setBusy(null);
    if (error) return toast.error("Couldn't update the pledge", error.message);
    toast.success(message);
    onUpdated?.();
  }

  if (pledges.length === 0) {
    return (
      <Card className="px-6 py-10 text-center text-sm text-zinc-500">
        No donors have pledged yet. Send an alert or share the request to reach donors nearby.
      </Card>
    );
  }

  const sorted = [...pledges].sort((a, b) => ORDER[a.status] - ORDER[b.status]);

  return (
    <Card className="overflow-hidden">
      <ul className="divide-y divide-zinc-100">
        {sorted.map((p) => {
          const person = p.donor_profiles?.profiles;
          const name = person?.full_name || "Unknown donor";
          const done = p.status === "cancelled";
          return (
            <li key={p.id} className={cn("flex flex-wrap items-center justify-between gap-3 px-5 py-3.5", done && "opacity-60")}>
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex h-9 w-9 flex-none items-center justify-center rounded-md bg-blue-100 text-xs font-semibold text-blue-700">
                  {initials(name) || "?"}
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-medium">{name}</p>
                  <p className="text-xs text-zinc-500">
                    <span className="font-semibold text-brand-600">{p.donor_profiles?.blood_group}</span>
                    {" · "}
                    {p.status === "completed" && p.completed_at
                      ? `donated ${formatDate(p.completed_at)}`
                      : `pledged ${relativeTime(p.pledged_at)}`}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {person?.phone && !done && (
                  <a
                    href={`tel:${person.phone}`}
                    className="flex h-8 items-center gap-1.5 rounded-lg border border-zinc-200 px-2.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
                  >
                    <Phone className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" />
                    {person.phone}
                  </a>
                )}
                {person?.email && !done && (
                  <a
                    href={`mailto:${person.email}`}
                    aria-label={`Email ${name}`}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 text-zinc-700 hover:bg-zinc-50"
                  >
                    <Mail className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" />
                  </a>
                )}
                <Badge tone={PLEDGE_STATUS_TONE[p.status]}>{LABEL[p.status]}</Badge>
                {requestIsOpen && p.status === "willing" && (
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={busy === p.id}
                    onClick={() => updateStatus(p, "confirmed", `${name} confirmed`)}
                  >
                    Confirm
                  </Button>
                )}
                {requestIsOpen && p.status === "confirmed" && (
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={busy === p.id}
                    onClick={() => updateStatus(p, "completed", `Donation by ${name} recorded`)}
                  >
                    Mark donated
                  </Button>
                )}
                {requestIsOpen && (p.status === "willing" || p.status === "confirmed") && (
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={busy === p.id}
                    onClick={() => updateStatus(p, "cancelled", `${name} marked as not coming`)}
                  >
                    No-show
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
