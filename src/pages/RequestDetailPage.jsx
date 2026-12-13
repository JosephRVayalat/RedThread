import { Link, useParams } from "react-router-dom";
import { ArrowLeft, CircleCheck, Clock, Navigation, SearchX, Users, XCircle } from "lucide-react";
import { useState } from "react";
import { useRealtimeRequest } from "../hooks/useRealtimeRequest";
import { useMyPledges } from "../hooks/useMyPledges";
import { useAuth } from "../context/AuthContext";
import { supabase } from "../services/supabaseClient";
import { canReceiveFrom, eligibleBy, isCompatible, nextEligibleDate } from "../lib/blood";
import { directionsUrl, formatDate, formatDateTime, isOverdue, relativeTime } from "../lib/format";
import DonorPledgeList from "../components/admin/DonorPledgeList";
import BroadcastButton from "../components/admin/BroadcastButton";
import ShareButton from "../components/requests/ShareButton";
import { RequestMap } from "../components/map";
import {
  Badge,
  BloodBadge,
  Button,
  Card,
  EmptyState,
  Progress,
  REQUEST_STATUS_TONE,
  Skeleton,
  useToast,
} from "../components/ui";

export default function RequestDetailPage() {
  const { id } = useParams();
  const { isAdmin } = useAuth();
  const { request, pledges, loading, refresh } = useRealtimeRequest(id, { withPledges: isAdmin });

  if (loading) {
    return (
      <Page>
        <Skeleton className="h-10 w-2/3" />
        <Skeleton className="h-32" />
        <Skeleton className="h-56" />
      </Page>
    );
  }
  if (!request) {
    return (
      <Page>
        <EmptyState
          icon={SearchX}
          title="This request isn't available"
          action={
            <Link to="/">
              <Button variant="outline">Back to dashboard</Button>
            </Link>
          }
        >
          It may have been fulfilled or cancelled, or the link is wrong.
        </EmptyState>
      </Page>
    );
  }

  const isUrgent = request.urgency === "urgent";
  const overdue = isOverdue(request);
  const hasMap = request.hospital_lat != null && request.hospital_lng != null;

  return (
    <Page>
      <Link
        to={isAdmin ? "/admin" : "/dashboard"}
        className="flex items-center gap-1 self-start text-sm font-medium text-blue-700 hover:underline"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        {isAdmin ? "All requests" : "Dashboard"}
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="text-[28px] font-semibold leading-tight">{request.hospital_name}</h1>
          <p className="text-sm text-zinc-500">{request.hospital_address}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {isUrgent && <Badge tone="urgent">Urgent</Badge>}
          {overdue && <Badge tone="warning">Overdue</Badge>}
          <Badge tone={REQUEST_STATUS_TONE[request.status]}>{request.status}</Badge>
        </div>
      </div>

      <Card className="flex flex-col gap-5 p-5">
        <div className="flex flex-wrap items-center gap-5">
          <BloodBadge group={request.blood_group} />
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <div className="flex flex-wrap justify-between gap-2 text-sm">
              <span className="font-medium">
                {request.units_fulfilled} of {request.units_required} units donated
              </span>
              <span className="flex items-center gap-1.5 text-zinc-500">
                <Clock className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" />
                Needed by {formatDateTime(request.required_date)} ({relativeTime(request.required_date)})
              </span>
            </div>
            <Progress value={(request.units_fulfilled / request.units_required) * 100} urgent={isUrgent} className="h-2" />
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-100 pt-4">
          <span className="flex flex-wrap items-center gap-1.5 text-[13px] text-zinc-600">
            <Users className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" />
            Donors who can give:
            {canReceiveFrom(request.blood_group).map((g) => (
              <span key={g} className="rounded bg-zinc-100 px-1.5 py-0.5 text-xs font-semibold text-zinc-700">
                {g}
              </span>
            ))}
          </span>
          <ShareButton request={request} size="sm" />
        </div>
      </Card>

      {!isAdmin && <DonorPledgePanel request={request} />}

      {hasMap && (
        <Card className="flex flex-col gap-3 p-3">
          <RequestMap lat={request.hospital_lat} lng={request.hospital_lng} />
          <a
            href={directionsUrl(request.hospital_lat, request.hospital_lng)}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-1.5 self-start px-2 pb-1 text-sm font-medium text-blue-700 hover:underline"
          >
            <Navigation className="h-4 w-4" aria-hidden="true" />
            Get directions
          </a>
        </Card>
      )}

      {isAdmin && <AdminPanel request={request} pledges={pledges} refresh={refresh} />}
    </Page>
  );
}

function DonorPledgePanel({ request }) {
  const { donorProfile } = useAuth();
  const { byRequest, busy, pledge, withdraw, loading } = useMyPledges();
  const mine = byRequest.get(request.id);
  const active = mine && (mine.status === "willing" || mine.status === "confirmed");

  if (loading || !donorProfile) return null;

  let body;
  if (mine?.status === "completed") {
    body = (
      <Message icon={CircleCheck} tone="text-green-600" title="You donated for this request. Thank you!">
        Recorded on {formatDate(mine.completed_at)}.
      </Message>
    );
  } else if (active) {
    body = (
      <>
        <Message
          icon={CircleCheck}
          tone="text-green-600"
          title={mine.status === "confirmed" ? "The hospital has confirmed your donation" : "You've pledged to donate"}
        >
          {mine.status === "confirmed"
            ? "Please go to the hospital at the agreed time. Bring an ID."
            : "The hospital will contact you on your phone to arrange a time."}
        </Message>
        <Button variant="ghost" onClick={() => withdraw(mine)} disabled={busy === request.id}>
          I can't make it
        </Button>
      </>
    );
  } else if (request.status !== "open" || isOverdue(request)) {
    body = (
      <Message icon={XCircle} tone="text-zinc-400" title={`This request is ${request.status === "open" ? "past its date" : request.status}`}>
        No more donors are needed for it.
      </Message>
    );
  } else if (!isCompatible(donorProfile.blood_group, request.blood_group)) {
    body = (
      <Message icon={XCircle} tone="text-zinc-400" title={`Your blood group (${donorProfile.blood_group}) can't be used for this patient`}>
        Sharing the request still helps find the right donor.
      </Message>
    );
  } else if (!eligibleBy(donorProfile.last_donated_at, request.required_date)) {
    body = (
      <Message icon={Clock} tone="text-blue-600" title="You're still recovering from your last donation">
        You can donate again from {formatDate(nextEligibleDate(donorProfile.last_donated_at))}.
      </Message>
    );
  } else {
    body = (
      <>
        <Message icon={CircleCheck} tone="text-blue-600" title="You can help with this request">
          Pledge and the hospital will call you to arrange a time.
        </Message>
        <Button size="lg" onClick={() => pledge(request)} disabled={busy === request.id}>
          {busy === request.id ? "Pledging…" : "I can donate"}
        </Button>
      </>
    );
  }

  return <Card className="flex flex-wrap items-center justify-between gap-4 p-5">{body}</Card>;
}

function Message({ icon: Icon, tone, title, children }) {
  return (
    <div className="flex min-w-0 flex-[1_1_280px] items-start gap-3">
      <Icon className={`mt-0.5 h-5 w-5 flex-none ${tone}`} aria-hidden="true" />
      <div className="flex flex-col gap-0.5">
        <p className="font-medium">{title}</p>
        <p className="text-sm text-zinc-500">{children}</p>
      </div>
    </div>
  );
}

function AdminPanel({ request, pledges, refresh }) {
  const toast = useToast();
  const [saving, setSaving] = useState(false);

  async function updateStatus(status) {
    setSaving(true);
    const { error } = await supabase.from("blood_requests").update({ status }).eq("id", request.id);
    setSaving(false);
    if (error) return toast.error("Couldn't update the request", error.message);
    toast.success(status === "fulfilled" ? "Marked as fulfilled" : "Request cancelled");
    refresh();
  }

  return (
    <div className="flex flex-col gap-6">
      {request.status === "open" ? (
        <Card className="flex flex-wrap items-start justify-between gap-4 p-5">
          <BroadcastButton requestId={request.id} />
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => updateStatus("fulfilled")} disabled={saving}>
              <CircleCheck className="h-4 w-4 text-green-600" aria-hidden="true" />
              Mark fulfilled
            </Button>
            <Button variant="ghost" onClick={() => updateStatus("cancelled")} disabled={saving}>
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
  );
}

function Page({ children }) {
  return <div className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-6 sm:py-8">{children}</div>;
}
