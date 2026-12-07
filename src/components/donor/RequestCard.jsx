import { useState } from "react";
import { Check, Clock, MapPin } from "lucide-react";
import { supabase } from "../../services/supabaseClient";
import { useAuth } from "../../context/AuthContext";
import { Badge, Button, Card, Progress } from "../ui";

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

  const pct = Math.round((request.units_fulfilled / request.units_required) * 100);

  return (
    <Card className="flex flex-wrap items-center gap-5 p-5">
      <div className="flex h-14 w-14 flex-none items-center justify-center rounded-lg bg-red-50 font-display text-lg font-bold text-brand-600">
        {request.blood_group}
      </div>

      <div className="flex min-w-0 flex-[1_1_320px] flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-body text-base font-semibold">{request.hospital_name}</h3>
          <Badge tone={isUrgent ? "urgent" : "routine"}>{isUrgent ? "Urgent" : "Routine"}</Badge>
        </div>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-zinc-500">
          <span className="flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" />
            {request.hospital_address} · {request.distance_km} km away
          </span>
          <span className="flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" />
            Needed by {new Date(request.required_date).toLocaleDateString()}
          </span>
        </div>
        <div className="flex max-w-sm items-center gap-3">
          <Progress value={pct} urgent={isUrgent} />
          <span className="whitespace-nowrap text-xs font-medium text-zinc-700">
            {request.units_fulfilled} of {request.units_required} units
          </span>
        </div>
      </div>

      {alreadyPledged ? (
        <Button variant="success" size="lg" disabled>
          <Check className="h-4 w-4" aria-hidden="true" />
          Pledged
        </Button>
      ) : (
        <Button size="lg" onClick={pledge} disabled={submitting}>
          {submitting ? "Submitting…" : "I can donate"}
        </Button>
      )}
    </Card>
  );
}
