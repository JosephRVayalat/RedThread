import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronRight, Plus } from "lucide-react";
import { supabase } from "../services/supabaseClient";
import CreateRequestModal from "../components/admin/CreateRequestModal";
import { Badge, Button, Card, Progress, REQUEST_STATUS_TONE, Segmented } from "../components/ui";

export default function AdminDashboard() {
  const [requests, setRequests] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("all");

  useEffect(() => {
    load();
  }, []);

  async function load() {
    setLoading(true);
    const { data, error } = await supabase
      .from("blood_requests")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) console.error(error.message);
    setRequests(data ?? []);
    setLoading(false);
  }

  const shown = filter === "all" ? requests : requests.filter((r) => r.status === filter);

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-8">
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

      <Segmented
        className="self-start"
        value={filter}
        onChange={setFilter}
        options={[
          { value: "all", label: "All" },
          { value: "open", label: "Open" },
          { value: "fulfilled", label: "Fulfilled" },
          { value: "cancelled", label: "Cancelled" },
        ]}
      />

      {loading ? (
        <Card className="h-64 animate-pulse bg-zinc-100" />
      ) : shown.length === 0 ? (
        <Card className="px-6 py-12 text-center text-sm text-zinc-500">No requests here yet.</Card>
      ) : (
        <Card className="overflow-hidden">
          <ul className="divide-y divide-zinc-100">
            {shown.map((r) => (
              <li key={r.id}>
                <Link
                  to={`/requests/${r.id}`}
                  className="flex flex-wrap items-center gap-4 px-5 py-4 transition-colors hover:bg-blue-50/50"
                >
                  <span className="flex h-10 w-10 flex-none items-center justify-center rounded-lg bg-red-50 font-display text-sm font-bold text-brand-600">
                    {r.blood_group}
                  </span>
                  <div className="flex min-w-0 flex-[1_1_240px] flex-col gap-0.5">
                    <span className="flex flex-wrap items-center gap-2 font-medium">
                      {r.hospital_name}
                      {r.urgency === "urgent" && <Badge tone="urgent">Urgent</Badge>}
                    </span>
                    <span className="text-xs text-zinc-500">
                      Needed by {new Date(r.required_date).toLocaleDateString()}
                    </span>
                  </div>
                  <div className="flex w-40 items-center gap-2">
                    <Progress
                      value={(r.units_fulfilled / r.units_required) * 100}
                      urgent={r.urgency === "urgent"}
                    />
                    <span className="whitespace-nowrap text-xs tabular-nums text-zinc-600">
                      {r.units_fulfilled}/{r.units_required}
                    </span>
                  </div>
                  <Badge tone={REQUEST_STATUS_TONE[r.status]} className="w-20 justify-center">
                    {r.status}
                  </Badge>
                  <ChevronRight className="h-4 w-4 text-zinc-400" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {showModal && (
        <CreateRequestModal
          onClose={() => setShowModal(false)}
          onCreated={(newReq) => {
            setRequests((prev) => [newReq, ...prev]);
            setShowModal(false);
          }}
        />
      )}
    </div>
  );
}
