import { useEffect, useMemo, useState } from "react";
import { Mail, Phone, Search, Users } from "lucide-react";
import { supabase } from "../services/supabaseClient";
import { BLOOD_GROUPS, cooldownStatus } from "../lib/blood";
import { formatDate } from "../lib/format";
import { Badge, BloodBadge, Card, EmptyState, Input, Segmented, Select, Skeleton, useToast } from "../components/ui";

const STATUS = {
  ready: { label: "Ready", tone: "success" },
  cooling: { label: "Recovering", tone: "info" },
  paused: { label: "Paused", tone: "neutral" },
};

function donorStatus(d) {
  if (!d.is_available) return "paused";
  return cooldownStatus(d.last_donated_at).eligible ? "ready" : "cooling";
}

export default function AdminDonorsPage() {
  const toast = useToast();
  const [donors, setDonors] = useState(null);
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState("");
  const [status, setStatus] = useState("all");

  useEffect(() => {
    supabase
      .from("donor_profiles")
      .select(
        "id, blood_group, is_available, last_donated_at, formatted_address, donation_count, profiles(full_name, phone, email, created_at)"
      )
      .then(({ data, error }) => {
        if (error) toast.error("Couldn't load donors", error.message);
        setDonors(
          (data ?? [])
            .map((d) => ({ ...d, status: donorStatus(d) }))
            .sort((a, b) => (a.profiles?.full_name ?? "").localeCompare(b.profiles?.full_name ?? ""))
        );
      });
  }, [toast]);

  const shown = useMemo(() => {
    if (!donors) return [];
    const q = query.trim().toLowerCase();
    return donors.filter(
      (d) =>
        (!group || d.blood_group === group) &&
        (status === "all" || d.status === status) &&
        (!q ||
          d.profiles?.full_name?.toLowerCase().includes(q) ||
          d.profiles?.phone?.includes(q) ||
          d.profiles?.email?.toLowerCase().includes(q) ||
          d.formatted_address?.toLowerCase().includes(q))
    );
  }, [donors, query, group, status]);

  const counts = useMemo(() => {
    const c = { all: donors?.length ?? 0, ready: 0, cooling: 0, paused: 0 };
    for (const d of donors ?? []) c[d.status] += 1;
    return c;
  }, [donors]);

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-6 sm:py-8">
      <div className="flex flex-col gap-1">
        <h1 className="text-[28px] font-semibold">Donors</h1>
        <p className="text-sm text-zinc-500">Everyone registered, who's ready to give, and how to reach them.</p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Segmented
          value={status}
          onChange={setStatus}
          options={[
            { value: "all", label: `All (${counts.all})` },
            { value: "ready", label: `Ready (${counts.ready})` },
            { value: "cooling", label: `Recovering (${counts.cooling})` },
            { value: "paused", label: `Paused (${counts.paused})` },
          ]}
        />
        <div className="flex flex-1 flex-wrap gap-3 sm:justify-end">
          <Select value={group} onChange={(e) => setGroup(e.target.value)} className="w-32" aria-label="Blood group">
            <option value="">All groups</option>
            {BLOOD_GROUPS.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </Select>
          <label className="relative min-w-0 flex-1 sm:max-w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" aria-hidden="true" />
            <span className="sr-only">Search donors</span>
            <Input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Name, phone, email or area"
              className="pl-9"
            />
          </label>
        </div>
      </div>

      {!donors ? (
        <Skeleton className="h-80" />
      ) : shown.length === 0 ? (
        <EmptyState icon={Users} title={donors.length ? "No donors match these filters" : "No donors yet"}>
          {donors.length ? "Try another blood group or clear the search." : "Donors appear here when they register."}
        </EmptyState>
      ) : (
        <Card className="overflow-hidden">
          <ul className="divide-y divide-zinc-100">
            {shown.map((d) => {
              const p = d.profiles ?? {};
              const s = STATUS[d.status];
              const cd = cooldownStatus(d.last_donated_at);
              return (
                <li key={d.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3.5 sm:px-5">
                  <BloodBadge group={d.blood_group} size="sm" muted={d.status === "paused"} />
                  <div className="flex min-w-0 flex-[1_1_200px] flex-col">
                    <span className="flex items-center gap-2 font-medium">
                      {p.full_name || "Unnamed donor"}
                    </span>
                    <span className="truncate text-xs text-zinc-500">{d.formatted_address}</span>
                  </div>
                  <div className="flex min-w-[150px] flex-col text-xs text-zinc-600">
                    <span>
                      {d.donation_count > 0 ? `${d.donation_count} donation${d.donation_count === 1 ? "" : "s"}` : "No donations yet"}
                    </span>
                    <span className="text-zinc-400">
                      {d.status === "cooling"
                        ? `Ready ${formatDate(cd.nextDate, { year: undefined })}`
                        : d.last_donated_at
                          ? `Last ${formatDate(d.last_donated_at)}`
                          : `Joined ${formatDate(p.created_at)}`}
                    </span>
                  </div>
                  <Badge tone={s.tone} className="w-24 justify-center">
                    {s.label}
                  </Badge>
                  <div className="flex gap-2">
                    {p.phone && (
                      <a
                        href={`tel:${p.phone}`}
                        aria-label={`Call ${p.full_name}`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 hover:bg-zinc-50"
                      >
                        <Phone className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" />
                      </a>
                    )}
                    {p.email && (
                      <a
                        href={`mailto:${p.email}`}
                        aria-label={`Email ${p.full_name}`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 hover:bg-zinc-50"
                      >
                        <Mail className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" />
                      </a>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </Card>
      )}
    </div>
  );
}
