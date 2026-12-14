import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Activity, CircleCheck, HeartHandshake, Users } from "lucide-react";
import { supabase } from "../services/supabaseClient";
import { BLOOD_GROUPS, cooldownStatus } from "../lib/blood";
import { weeklyCounts } from "../lib/analytics";
import WeeklyBars from "../components/admin/WeeklyBars";
import { Badge, Card, REQUEST_STATUS_TONE, Skeleton, StatCard, useToast } from "../components/ui";

const head = (q) => q.select("*", { count: "exact", head: true });

export default function AdminAnalyticsPage() {
  const toast = useToast();
  const [data, setData] = useState(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const since = new Date(Date.now() - 12 * 7 * 86_400_000).toISOString();
      const [completed, fulfilled, pledges, notified, donors, recentDonations, latest] = await Promise.all([
        head(supabase.from("request_pledges")).eq("status", "completed"),
        head(supabase.from("blood_requests")).eq("status", "fulfilled"),
        head(supabase.from("request_pledges")),
        head(supabase.from("notifications")),
        supabase.from("donor_profiles").select("blood_group, is_available, last_donated_at"),
        supabase.from("request_pledges").select("completed_at").eq("status", "completed").gte("completed_at", since),
        supabase
          .from("blood_requests")
          .select("id, hospital_name, blood_group, units_fulfilled, units_required, urgency, status")
          .order("created_at", { ascending: false })
          .limit(6),
      ]);
      if (cancelled) return;
      const failed = [completed, fulfilled, pledges, notified, donors, recentDonations, latest].find((r) => r.error);
      if (failed) toast.error("Some numbers couldn't load", failed.error.message);

      const pool = Object.fromEntries(BLOOD_GROUPS.map((g) => [g, { ready: 0, cooling: 0, paused: 0 }]));
      for (const d of donors.data ?? []) {
        const bucket = pool[d.blood_group];
        if (!d.is_available) bucket.paused += 1;
        else if (cooldownStatus(d.last_donated_at).eligible) bucket.ready += 1;
        else bucket.cooling += 1;
      }
      const ready = Object.values(pool).reduce((n, b) => n + b.ready, 0);

      setData({
        completed: completed.count ?? 0,
        fulfilled: fulfilled.count ?? 0,
        responseRate: notified.count ? `${Math.round(((pledges.count ?? 0) / notified.count) * 100)}%` : "—",
        donorTotal: donors.data?.length ?? 0,
        ready,
        pool,
        weekly: weeklyCounts((recentDonations.data ?? []).map((r) => r.completed_at), 12),
        recent: latest.data ?? [],
      });
    })();
    return () => {
      cancelled = true;
    };
  }, [toast]);

  if (!data) {
    return (
      <div className="mx-auto grid max-w-6xl grid-cols-2 gap-4 px-4 py-8 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-32" />
        ))}
        <Skeleton className="col-span-2 h-72 lg:col-span-4" />
      </div>
    );
  }

  const maxPool = Math.max(1, ...Object.values(data.pool).map((b) => b.ready + b.cooling));
  const weeklyTotal = data.weekly.reduce((n, w) => n + w.count, 0);

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-6 sm:py-8">
      <div className="flex flex-col gap-1">
        <h1 className="text-[28px] font-semibold">Network analytics</h1>
        <p className="text-sm text-zinc-500">How donors are responding across all requests.</p>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard icon={HeartHandshake} label="Donations" value={data.completed} hint="Pledges marked donated" />
        <StatCard icon={CircleCheck} label="Requests fulfilled" value={data.fulfilled} />
        <StatCard icon={Activity} label="Response rate" value={data.responseRate} hint="Pledges per alert sent" />
        <StatCard
          icon={Users}
          label="Donors ready now"
          value={data.ready}
          hint={`of ${data.donorTotal} registered`}
        />
      </div>

      <div className="flex flex-wrap gap-4">
        <Card className="flex min-w-0 flex-[2_1_420px] flex-col gap-4 p-5">
          <div>
            <h2 className="font-body text-[15px] font-semibold">Donations per week</h2>
            <p className="text-[13px] text-zinc-500">
              {weeklyTotal} in the last 12 weeks
            </p>
          </div>
          <WeeklyBars data={data.weekly} />
        </Card>

        <Card className="flex min-w-0 flex-[1_1_300px] flex-col gap-4 p-5">
          <div>
            <h2 className="font-body text-[15px] font-semibold">Donors by blood group</h2>
            <p className="text-[13px] text-zinc-500">Alerts on. Darker: ready now. Lighter: recovering.</p>
          </div>
          <ul className="flex flex-col gap-2.5">
            {BLOOD_GROUPS.map((g) => {
              const b = data.pool[g];
              return (
                <li key={g} className="grid grid-cols-[36px_minmax(0,1fr)_56px] items-center gap-3 text-[13px]">
                  <span className="font-semibold">{g}</span>
                  <div className="flex h-2.5 gap-[2px]" title={`${b.ready} ready, ${b.cooling} recovering`}>
                    {b.ready > 0 && <div className="h-full rounded-l bg-blue-600" style={{ width: `${(b.ready / maxPool) * 100}%` }} />}
                    {b.cooling > 0 && (
                      <div
                        className={`h-full bg-blue-200 ${b.ready ? "" : "rounded-l"} rounded-r`}
                        style={{ width: `${(b.cooling / maxPool) * 100}%` }}
                      />
                    )}
                    {b.ready === 0 && b.cooling === 0 && <div className="h-full w-full rounded bg-zinc-100" />}
                  </div>
                  <span className="text-right tabular-nums text-zinc-700">
                    {b.ready}
                    {b.cooling > 0 && <span className="text-zinc-400"> +{b.cooling}</span>}
                  </span>
                </li>
              );
            })}
          </ul>
          <Link to="/admin/donors" className="text-[13px] font-medium text-blue-700 hover:underline">
            Open donor directory
          </Link>
        </Card>
      </div>

      <Card className="flex min-w-0 flex-col">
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
              {data.recent.map((r) => (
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
                  <td className="border-b border-zinc-100 px-3 py-3.5">{r.urgency === "urgent" ? "Urgent" : "Routine"}</td>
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
  );
}
