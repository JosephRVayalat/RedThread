import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AlarmClock, ChevronRight, ClipboardList, Hourglass, Plus, Search, Siren, UserCheck } from "lucide-react";
import { supabase } from "../services/supabaseClient";
import { formatDateTime, isOverdue, relativeTime } from "../lib/format";
import CreateRequestModal from "../components/admin/CreateRequestModal";
import {
  Badge,
  BloodBadge,
  Button,
  Card,
  EmptyState,
  Input,
  Progress,
  REQUEST_STATUS_TONE,
  Segmented,
  Skeleton,
  StatCard,
  useToast,
} from "../components/ui";

export default function AdminDashboard() {
  const navigate = useNavigate();
  const toast = useToast();
  const [requests, setRequests] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("open");
  const [query, setQuery] = useState("");

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from("blood_requests")
      .select("*, request_pledges(status)")
      .order("created_at", { ascending: false });
    if (error) toast.error("Couldn't load requests", error.message);
    setRequests(data ?? []);
    setLoading(false);
  }, [toast]);

  useEffect(() => {
    load();
    const channel = supabase
      .channel("admin-requests")
      .on("postgres_changes", { event: "*", schema: "public", table: "blood_requests" }, () => load())
      .on("postgres_changes", { event: "*", schema: "public", table: "request_pledges" }, () => load())
      .subscribe();
    return () => supabase.removeChannel(channel);
  }, [load]);

  const enriched = useMemo(
    () =>
      requests.map((r) => {
        const pledges = r.request_pledges ?? [];
        return {
          ...r,
          overdue: isOverdue(r),
          waiting: pledges.filter((p) => p.status === "willing").length,
          coming: pledges.filter((p) => p.status === "willing" || p.status === "confirmed").length,
        };
      }),
    [requests]
  );

  const open = enriched.filter((r) => r.status === "open");
  const counts = {
    open: open.length,
    urgent: open.filter((r) => r.urgency === "urgent").length,
    overdue: open.filter((r) => r.overdue).length,
    waiting: open.reduce((n, r) => n + r.waiting, 0),
  };

  const q = query.trim().toLowerCase();
  const shown = enriched.filter(
    (r) =>
      (filter === "all" || r.status === filter) &&
      (!q || r.hospital_name.toLowerCase().includes(q) || r.blood_group.toLowerCase() === q || r.hospital_address.toLowerCase().includes(q))
  );

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-6 sm:py-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="text-[28px] font-semibold">Blood requests</h1>
          <p className="text-sm text-zinc-500">Create requests, alert donors and track pledges.</p>
        </div>
        <Button onClick={() => setShowModal(true)}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          New request
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard icon={ClipboardList} label="Open requests" value={counts.open} />
        <StatCard icon={Siren} label="Urgent" value={counts.urgent} />
        <StatCard icon={AlarmClock} label="Past their date" value={counts.overdue} hint={counts.overdue ? "Close or extend them" : undefined} />
        <StatCard icon={UserCheck} label="Pledges to confirm" value={counts.waiting} />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmented
          value={filter}
          onChange={setFilter}
          options={[
            { value: "open", label: "Open" },
            { value: "fulfilled", label: "Fulfilled" },
            { value: "cancelled", label: "Cancelled" },
            { value: "all", label: "All" },
          ]}
        />
        <label className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" aria-hidden="true" />
          <span className="sr-only">Search requests</span>
          <Input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Hospital, area or blood group"
            className="pl-9"
          />
        </label>
      </div>

      {loading ? (
        <Skeleton className="h-64" />
      ) : shown.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title={q ? "No requests match your search" : `No ${filter === "all" ? "" : filter + " "}requests`}
          action={
            !q &&
            filter === "open" && (
              <Button onClick={() => setShowModal(true)}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                New request
              </Button>
            )
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <ul className="divide-y divide-zinc-100">
            {shown.map((r) => (
              <li key={r.id}>
                <Link
                  to={`/requests/${r.id}`}
                  className="flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-4 transition-colors hover:bg-blue-50/50 sm:px-5"
                >
                  <BloodBadge group={r.blood_group} size="sm" muted={r.status !== "open"} />
                  <div className="flex min-w-0 flex-[1_1_220px] flex-col gap-0.5">
                    <span className="flex flex-wrap items-center gap-2 font-medium">
                      {r.hospital_name}
                      {r.urgency === "urgent" && r.status === "open" && <Badge tone="urgent">Urgent</Badge>}
                      {r.overdue && <Badge tone="warning">Overdue</Badge>}
                    </span>
                    <span className="text-xs text-zinc-500">
                      Needed by {formatDateTime(r.required_date)}
                      {r.status === "open" && !r.overdue && ` · ${relativeTime(r.required_date)}`}
                    </span>
                  </div>
                  {r.status === "open" && (
                    <span className="flex items-center gap-1.5 text-xs text-zinc-600">
                      <Hourglass className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" />
                      {r.coming} pledged{r.waiting > 0 && <Badge tone="warning">{r.waiting} to confirm</Badge>}
                    </span>
                  )}
                  <div className="flex w-36 items-center gap-2">
                    <Progress value={(r.units_fulfilled / r.units_required) * 100} urgent={r.urgency === "urgent"} />
                    <span className="whitespace-nowrap text-xs tabular-nums text-zinc-600">
                      {r.units_fulfilled}/{r.units_required}
                    </span>
                  </div>
                  <Badge tone={REQUEST_STATUS_TONE[r.status]} className="w-20 justify-center">
                    {r.status}
                  </Badge>
                  <ChevronRight className="hidden h-4 w-4 text-zinc-400 sm:block" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {showModal && (
        <CreateRequestModal
          onClose={() => setShowModal(false)}
          onCreated={(created) => {
            setShowModal(false);
            toast.success("Request created", "Alert nearby donors from the request page.");
            navigate(`/requests/${created.id}`);
          }}
        />
      )}
    </div>
  );
}
