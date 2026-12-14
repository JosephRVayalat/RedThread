import { useState } from "react";
import { CalendarClock, HeartPulse } from "lucide-react";
import { supabase } from "../../services/supabaseClient";
import { useAuth } from "../../context/AuthContext";
import { canGiveTo, cooldownStatus } from "../../lib/blood";
import { formatDate } from "../../lib/format";
import { BloodBadge, Card, Progress, Switch, useToast } from "../ui";

// The donor's own card: blood group, who they can help, whether they
// can donate today, and the alerts switch.
export default function DonorStatusCard({ donor }) {
  const { refreshProfile } = useAuth();
  const toast = useToast();
  const [available, setAvailable] = useState(donor.is_available);
  const [saving, setSaving] = useState(false);
  const cooldown = cooldownStatus(donor.last_donated_at);
  const gives = canGiveTo(donor.blood_group);

  async function toggle(next) {
    setSaving(true);
    setAvailable(next); // optimistic
    const { error } = await supabase
      .from("donor_profiles")
      .update({ is_available: next, updated_at: new Date().toISOString() })
      .eq("id", donor.id);
    setSaving(false);
    if (error) {
      setAvailable(!next);
      toast.error("Couldn't update your availability", error.message);
      return;
    }
    toast.success(next ? "Alerts turned on" : "Alerts paused", next ? "We'll tell you when someone nearby needs you." : "Turn them back on any time.");
    refreshProfile();
  }

  return (
    <Card className="grid gap-0 overflow-hidden md:grid-cols-[1.1fr_1fr_1fr]">
      <div className="flex items-center gap-4 border-b border-zinc-100 p-5 md:border-b-0 md:border-r">
        <BloodBadge group={donor.blood_group} size="lg" />
        <div className="flex min-w-0 flex-col gap-1">
          <span className="text-sm text-zinc-500">Your blood can help</span>
          <span className="text-[15px] font-semibold leading-snug">
            {gives.length === 8 ? "Every blood group" : gives.join(", ")}
          </span>
          <span className="text-xs text-zinc-500">
            {donor.donation_count > 0
              ? `${donor.donation_count} donation${donor.donation_count === 1 ? "" : "s"} through RedThread`
              : "Your first donation will show here"}
          </span>
        </div>
      </div>

      <div className="flex flex-col justify-center gap-2 border-b border-zinc-100 p-5 md:border-b-0 md:border-r">
        <span className="flex items-center gap-2 text-sm text-zinc-500">
          {cooldown.eligible ? (
            <HeartPulse className="h-4 w-4 text-green-600" aria-hidden="true" />
          ) : (
            <CalendarClock className="h-4 w-4 text-blue-600" aria-hidden="true" />
          )}
          Eligibility
        </span>
        {cooldown.eligible ? (
          <>
            <span className="text-base font-semibold text-green-700">You can donate today</span>
            <span className="text-xs text-zinc-500">
              {donor.last_donated_at ? `Last donation ${formatDate(donor.last_donated_at)}` : "No donation recorded yet"}
            </span>
          </>
        ) : (
          <>
            <span className="text-base font-semibold">Eligible again {formatDate(cooldown.nextDate, { year: undefined })}</span>
            <Progress value={cooldown.progress * 100} />
            <span className="text-xs text-zinc-500">
              {cooldown.daysLeft} days to go · you won't get alerts until then
            </span>
          </>
        )}
      </div>

      <div className="flex items-center justify-between gap-4 p-5">
        <div className="flex flex-col gap-1">
          <span className="text-sm text-zinc-500">Alerts</span>
          <span className={`text-base font-semibold ${available ? "text-green-700" : "text-zinc-700"}`}>
            {available ? "Available to donate" : "Paused"}
          </span>
          <span className="text-xs text-zinc-500">
            {available ? "SMS, email and in-app alerts are on" : "No alerts until you turn this on"}
          </span>
        </div>
        <Switch checked={available} onChange={toggle} disabled={saving} label="Available to donate" />
      </div>
    </Card>
  );
}
