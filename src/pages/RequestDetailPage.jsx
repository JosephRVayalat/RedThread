import { Link, useParams } from "react-router-dom";
import { ArrowLeft, CircleCheck, Clock, MapPin } from "lucide-react";
import { useRealtimeRequest } from "../hooks/useRealtimeRequest";
import { useAuth } from "../context/AuthContext";
import { supabase } from "../services/supabaseClient";
import DonorPledgeList from "../components/admin/DonorPledgeList";
import BroadcastButton from "../components/admin/BroadcastButton";
import { Badge, Button, Card, Progress, REQUEST_STATUS_TONE } from "../components/ui";

export default function RequestDetailPage() {
  const { id } = useParams();
  const { isAdmin } = useAuth();
  const { request, pledges, loading, refresh } = useRealtimeRequest(id);

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-8">
        <Card className="h-40 animate-pulse bg-zinc-100" />
      </div>
    );
  }
  if (!request) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-8">
        <Card className="px-6 py-12 text-center text-sm text-zinc-600">Request not found.</Card>
      </div>
    );
  }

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
    <div className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-8">
      {isAdmin && (
        <Link to="/admin" className="flex items-center gap-1 self-start text-sm font-medium text-blue-700 hover:underline">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          All requests
        </Link>
      )}

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="text-[28px] font-semibold">{request.hospital_name}</h1>
          <p className="flex items-center gap-1.5 text-sm text-zinc-500">
            <MapPin className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" />
            {request.hospital_address}
          </p>
        </div>
        <div className="flex gap-2">
          <Badge tone={isUrgent ? "urgent" : "routine"}>{isUrgent ? "Urgent" : "Routine"}</Badge>
          <Badge tone={REQUEST_STATUS_TONE[request.status]}>{request.status}</Badge>
        </div>
      </div>

      <Card className="flex flex-wrap items-center gap-5 p-5">
        <div className="flex h-14 w-14 flex-none items-center justify-center rounded-lg bg-red-50 font-display text-lg font-bold text-brand-600">
          {request.blood_group}
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <div className="flex flex-wrap justify-between gap-2 text-sm">
            <span className="font-medium">
              {request.units_fulfilled} of {request.units_required} units donated
            </span>
            <span className="flex items-center gap-1.5 text-zinc-500">
              <Clock className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" />
              Needed by {new Date(request.required_date).toLocaleString()}
            </span>
          </div>
          <Progress value={progressPct} urgent={isUrgent} className="h-2" />
        </div>
      </Card>

      {isAdmin && (
        <div className="flex flex-col gap-6">
          {/* Broadcast + status actions only make sense while the
              request is still open — freeze them once it's fulfilled
              or cancelled so nothing more can be done against it. */}
          {request.status === "open" ? (
            <Card className="flex flex-wrap items-start justify-between gap-4 p-5">
              <BroadcastButton requestId={id} />
              <div className="flex gap-2">
                <Button variant="outline" onClick={() => updateStatus("fulfilled")}>
                  <CircleCheck className="h-4 w-4 text-green-600" aria-hidden="true" />
                  Mark fulfilled
                </Button>
                <Button variant="ghost" onClick={() => updateStatus("cancelled")}>
                  Cancel request
                </Button>
              </div>
            </Card>
          ) : (
            <p className="rounded-lg border border-zinc-200 bg-zinc-100 px-4 py-3 text-sm text-zinc-600">
              This request is {request.status}. No further action needed.
            </p>
          )}

          <section className="flex flex-col gap-3">
            <h2 className="text-lg font-semibold">Donor pledges</h2>
            <DonorPledgeList pledges={pledges} request={request} onUpdated={refresh} />
          </section>
        </div>
      )}
    </div>
  );
}
