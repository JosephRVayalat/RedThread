import { useState } from "react";
import { supabase } from "../../services/supabaseClient";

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
    <div className="flex items-center gap-3 bg-white rounded-xl border border-gray-200 px-4 py-3">
      <button
        role="switch"
        aria-checked={isAvailable}
        disabled={saving}
        onClick={toggle}
        className={`relative w-11 h-6 rounded-full transition-colors disabled:opacity-50 ${
          isAvailable ? "bg-green-500" : "bg-gray-300"
        }`}
      >
        <span
          className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full transition-transform ${
            isAvailable ? "translate-x-5" : ""
          }`}
        />
      </button>
      <span className="text-sm font-medium">
        {isAvailable ? "Available to donate" : "Not currently available"}
      </span>
    </div>
  );
}
