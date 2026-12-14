import { Link } from "react-router-dom";
import { Check, ChevronRight, Clock, MapPin } from "lucide-react";
import { eligibleBy, nextEligibleDate } from "../../lib/blood";
import { formatDate, isDueSoon, relativeTime } from "../../lib/format";
import { Badge, BloodBadge, Button, Card, Progress } from "../ui";

// One request in the donor's feed. `request` is a get_requests_near_me row.
export default function RequestCard({ request, pledge, lastDonatedAt, busy, onPledge, onWithdraw }) {
  const isUrgent = request.urgency === "urgent";
  const pct = (request.units_fulfilled / request.units_required) * 100;
  const active = pledge && (pledge.status === "willing" || pledge.status === "confirmed");
  const canMakeIt = eligibleBy(lastDonatedAt, request.required_date);
  const dueSoon = isDueSoon(request);

  return (
    <Card className="group flex flex-wrap items-center gap-4 p-4 transition-shadow hover:shadow-md sm:gap-5 sm:p-5">
      <BloodBadge group={request.blood_group} />

      <Link to={`/requests/${request.id}`} className="flex min-w-0 flex-[1_1_280px] flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-body text-base font-semibold group-hover:text-blue-700">{request.hospital_name}</h3>
          {isUrgent && <Badge tone="urgent">Urgent</Badge>}
          {pledge?.status === "confirmed" && <Badge tone="info">Confirmed</Badge>}
        </div>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-zinc-500">
          <span className="flex min-w-0 items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 flex-none text-blue-600" aria-hidden="true" />
            <span className="truncate">{request.distance_km} km away</span>
          </span>
          <span className={`flex items-center gap-1.5 ${dueSoon ? "font-medium text-red-700" : ""}`}>
            <Clock className={`h-3.5 w-3.5 ${dueSoon ? "text-red-600" : "text-blue-600"}`} aria-hidden="true" />
            Needed {relativeTime(request.required_date)}
          </span>
        </div>
        <div className="flex max-w-sm items-center gap-3">
          <Progress value={pct} urgent={isUrgent} />
          <span className="whitespace-nowrap text-xs font-medium text-zinc-700">
            {request.units_fulfilled} of {request.units_required} units
          </span>
        </div>
      </Link>

      <div className="flex w-full items-center gap-2 sm:w-auto">
        {active ? (
          <>
            <Button variant="success" size="lg" disabled className="flex-1 sm:flex-none">
              <Check className="h-4 w-4" aria-hidden="true" />
              Pledged
            </Button>
            <Button variant="ghost" size="lg" onClick={() => onWithdraw(pledge)} disabled={busy}>
              Withdraw
            </Button>
          </>
        ) : canMakeIt ? (
          <Button size="lg" onClick={() => onPledge(request)} disabled={busy} className="flex-1 sm:flex-none">
            {busy ? "Pledging…" : "I can donate"}
          </Button>
        ) : (
          <span className="text-xs text-zinc-500">
            You can donate again from {formatDate(nextEligibleDate(lastDonatedAt), { year: undefined })}
          </span>
        )}
        <ChevronRight className="hidden h-4 w-4 text-zinc-300 sm:block" aria-hidden="true" />
      </div>
    </Card>
  );
}
