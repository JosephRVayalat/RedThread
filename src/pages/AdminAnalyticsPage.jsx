import { useEffect, useState } from "react";
import { supabase } from "../services/supabaseClient";

function StatCard({ label, value }) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-5">
      <p className="text-sm text-gray-500">{label}</p>
      <p className="font-display font-bold text-3xl mt-1">{value}</p>
    </div>
  );
}

export default function AdminAnalyticsPage() {
  const [stats, setStats] = useState(null);
  const [pool, setPool] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    load();
  }, []);

  async function load() {
    setLoading(true);

    // 1. Total donations arranged: completed pledges
    const { count: completedCount } = await supabase
      .from("request_pledges")
      .select("*", { count: "exact", head: true })
      .eq("status", "completed");

    // 2. Requests fulfilled
    const { count: fulfilledCount } = await supabase
      .from("blood_requests")
      .select("*", { count: "exact", head: true })
      .eq("status", "fulfilled");

    // 3. Donor response rate: willing+ pledges vs notifications sent.
    // NOTE (YOU): this approximates "notified donors" using rows in
    // `notifications` (one row is inserted per notified donor per
    // broadcast by the Edge Function) — adjust the query if you want
    // it scoped to a specific request instead of network-wide.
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

    // 4. Active available pool grouped by blood type
    const { data: donors } = await supabase
      .from("donor_profiles")
      .select("blood_group")
      .eq("is_available", true);

    const grouped = {};
    (donors ?? []).forEach((d) => {
      grouped[d.blood_group] = (grouped[d.blood_group] ?? 0) + 1;
    });
    setPool(Object.entries(grouped).sort((a, b) => b[1] - a[1]));

    setLoading(false);
  }

  if (loading) return <p className="p-6 text-gray-400">Loading analytics…</p>;

  return (
    <div className="max-w-4xl mx-auto px-4 py-6 flex flex-col gap-6">
      <h1 className="font-display font-bold text-2xl">Network Analytics</h1>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard label="Total donations arranged" value={stats.completedCount} />
        <StatCard label="Requests fulfilled" value={stats.fulfilledCount} />
        <StatCard label="Donor response rate" value={stats.responseRate} />
      </div>

      <div>
        <h2 className="font-display font-semibold text-lg mb-3">Active available pool by blood type</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {pool.length === 0 ? (
            <p className="text-sm text-gray-400 col-span-full">No available donors right now.</p>
          ) : (
            pool.map(([group, count]) => (
              <div key={group} className="bg-white rounded-xl border border-gray-200 p-4 text-center">
                <p className="font-display font-bold text-xl text-brand-600">{group}</p>
                <p className="text-sm text-gray-500">{count} donors</p>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
