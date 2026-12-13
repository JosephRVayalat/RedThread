import { Link } from "react-router-dom";
import { CalendarCheck2 } from "lucide-react";
import { formatDateTime } from "../../lib/format";
import { Badge, BloodBadge, Button, Card } from "../ui";

// The donor's active pledges, shown above the feed so they don't forget.
export default function UpcomingPledges({ pledges, onWithdraw, busy }) {
  if (pledges.length === 0) return null;
  return (
    <section className="flex flex-col gap-3">
      <h2 className="flex items-center gap-2 text-lg font-semibold">
        <CalendarCheck2 className="h-5 w-5 text-blue-600" aria-hidden="true" />
        Your upcoming donations
      </h2>
      <Card className="divide-y divide-zinc-100">
        {pledges.map((p) => {
          const r = p.blood_requests;
          if (!r) return null;
          return (
            <div key={p.id} className="flex flex-wrap items-center gap-4 px-5 py-4">
              <BloodBadge group={r.blood_group} size="sm" />
              <Link to={`/requests/${r.id}`} className="flex min-w-0 flex-[1_1_220px] flex-col gap-0.5 hover:text-blue-700">
                <span className="font-medium">{r.hospital_name}</span>
                <span className="text-xs text-zinc-500">Needed by {formatDateTime(r.required_date)}</span>
              </Link>
              <Badge tone={p.status === "confirmed" ? "info" : "warning"} className="normal-case">
                {p.status === "confirmed" ? "Confirmed by hospital" : "Waiting for hospital"}
              </Badge>
              <Button variant="ghost" size="sm" onClick={() => onWithdraw(p)} disabled={busy === p.request_id}>
                Withdraw
              </Button>
            </div>
          );
        })}
      </Card>
    </section>
  );
}
