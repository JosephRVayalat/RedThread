import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Activity, HeartHandshake, CircleCheck } from "lucide-react";
import { supabase } from "../services/supabaseClient";
import { Badge, Card, REQUEST_STATUS_TONE, StatCard } from "../components/ui";

export default function AdminAnalyticsPage() {
  const [stats, setStats] = useState(null);
  const [pool, setPool] = useState([]);
  const [recent, setRecent] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    load();
  }, []);

  async function load() {
    setLoading(true);


    const { count: completedCount } = await supabase
      .from("request_pledges")
      .select("*", { count: "exact", head: true })
      .eq("status", "completed");

    // 2. Requests fulfilled
    const { count: fulfilledCount } = await supabase
      .from("blood_requests")
      .select("*", { count: "exact", head: true })
      .eq("status", "fulfilled");


    const { count: pledgeCount } = await supabase
      .from("request_pledges")
      .select("*", { count: "exact", head: true });
    const { count: notifiedCount } = await supabase
      .from("notifications")
      .select("*", { count: "exact", head: true });
    const responseRate =
      notifiedCount && notifiedCount > 0
        ? `${Math.round(((pledgeCount ?? 0) / notifiedCount) * 100)}%`
        : "—";

    setStats({
      completedCount: completedCount ?? 0,
      fulfilledCount: fulfilledCount ?? 0,
      responseRate,
    });

    const { data: donors } = await supabase
      .from("donor_profiles")
      .select("blood_group")
      .eq("is_available", true);

    const grouped = {};
    (donors ?? []).forEach((d) => {
      grouped[d.blood_group] = (grouped[d.blood_group] ?? 0) + 1;
    });
    setPool(Object.entries(grouped).sort((a, b) => b[1] - a[1]));

    const { data: latest } = await supabase
      .from("blood_requests")
      .select("id, hospital_name, blood_group, units_fulfilled, units_required, urgency, status")
      .order("created_at", { ascending: false })
      .limit(5);
    setRecent(latest ?? []);

    setLoading(false);
  }

  if (loading) {
    return (
      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-4 px-4 py-8 sm:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <Card key={i} className="h-32 animate-pulse bg-zinc-100" />
        ))}
      </div>
    );
  }

  const maxPool = pool.length ? pool[0][1] : 0;

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-8">
      <div className="flex flex-col gap-1">
        <h1 className="text-[28px] font-semibold">Network analytics</h1>
        <p className="text-sm text-zinc-500">How donors are responding across all requests.</p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          icon={HeartHandshake}
          label="Donations arranged"
          value={stats.completedCount}
          hint="Pledges marked completed"
        />
        <StatCard
          icon={CircleCheck}
          label="Requests fulfilled"
          value={stats.fulfilledCount}
          hint="Status set to fulfilled"
        />
        <StatCard
          icon={Activity}
          label="Donor response rate"
          value={stats.responseRate}
          hint="Pledges per alert sent"
        />
      </div>

      <div className="flex flex-wrap gap-4">
        <Card className="flex min-w-0 flex-[1_1_320px] flex-col gap-4 p-5">
          <div>
            <h2 className="font-body text-[15px] font-semibold">Available donors by blood group</h2>
            <p className="text-[13px] text-zinc-500">Donors who currently have alerts turned on</p>
          </div>
          {pool.length === 0 ? (
            <p className="text-sm text-zinc-500">No available donors right now.</p>
          ) : (
            <ul className="flex flex-col gap-2.5">
              {pool.map(([group, count]) => (
                <li key={group} className="grid grid-cols-[40px_minmax(0,1fr)_32px] items-center gap-3 text-[13px]">
                  <span className="font-semibold">{group}</span>
                  <div className="h-2.5 rounded-r bg-zinc-100">
                    <div
                      className="h-full rounded-r bg-blue-600"
                      style={{ width: `${Math.round((count / maxPool) * 100)}%` }}
                    />
                  </div>
                  <span className="text-right tabular-nums text-zinc-700">{count}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="flex min-w-0 flex-[2_1_420px] flex-col">
          <div className="flex items-center justify-between gap-3 px-5 pb-3 pt-5">
            <h2 className="font-body text-[15px] font-semibold">Recent requests</h2>
            <Link to="/admin" className="text-[13px] font-medium text-blue-700 hover:underline">
              View all
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] border-collapse text-[13px]">
              <thead>
                <tr className="text-left text-zinc-500">
                  <th className="border-b border-zinc-200 px-5 py-2.5 font-medium">Hospital</th>
                  <th className="border-b border-zinc-200 px-3 py-2.5 font-medium">Group</th>
                  <th className="border-b border-zinc-200 px-3 py-2.5 font-medium">Units</th>
                  <th className="border-b border-zinc-200 px-3 py-2.5 font-medium">Urgency</th>
                  <th className="border-b border-zinc-200 px-5 py-2.5 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {recent.map((r) => (
                  <tr key={r.id} className="hover:bg-zinc-50">
                    <td className="border-b border-zinc-100 px-5 py-3.5 font-medium">
                      <Link to={`/requests/${r.id}`} className="hover:text-blue-700">
                        {r.hospital_name}
                      </Link>
                    </td>
                    <td className="border-b border-zinc-100 px-3 py-3.5 font-semibold text-brand-600">{r.blood_group}</td>
                    <td className="border-b border-zinc-100 px-3 py-3.5 tabular-nums">
                      {r.units_fulfilled} / {r.units_required}
                    </td>
                    <td className="border-b border-zinc-100 px-3 py-3.5">
                      {r.urgency === "urgent" ? "Urgent" : "Routine"}
                    </td>
                    <td className="border-b border-zinc-100 px-5 py-3.5">
                      <Badge tone={REQUEST_STATUS_TONE[r.status]}>{r.status}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </div>
  );
}
