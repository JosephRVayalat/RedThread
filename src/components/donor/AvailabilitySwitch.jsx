import { useState } from "react";
import { supabase } from "../../services/supabaseClient";
import { Card } from "../ui";

export default function AvailabilitySwitch({ donorId, isAvailable, onChange }) {
  const [saving, setSaving] = useState(false);

  async function toggle() {
    setSaving(true);
    const next = !isAvailable;
    const { error } = await supabase
      .from("donor_profiles")
      .update({ is_available: next, updated_at: new Date().toISOString() })
      .eq("id", donorId);
    setSaving(false);
    if (error) {
      console.error(error.message);
      return;
    }
    onChange(next);
  }

  return (
    <Card className="flex items-center justify-between gap-4 p-5">
      <div className="flex flex-col gap-1">
        <span className="text-sm text-zinc-500">Availability</span>
        <span className={`text-base font-semibold ${isAvailable ? "text-green-700" : "text-zinc-700"}`}>
          {isAvailable ? "Available to donate" : "Paused"}
        </span>
        <span className="text-xs text-zinc-500">
          {isAvailable ? "You'll get alerts for matches" : "No alerts until you turn this on"}
        </span>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={isAvailable}
        aria-label="Available to donate"
        disabled={saving}
        onClick={toggle}
        className={`relative h-6 w-11 flex-none rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 disabled:opacity-50 ${
          isAvailable ? "bg-green-600" : "bg-zinc-300"
        }`}
      >
        <span
          className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
            isAvailable ? "translate-x-5" : ""
          }`}
        />
      </button>
    </Card>
  );
}
