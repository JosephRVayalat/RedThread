import { BLOOD_GROUPS } from "../../lib/blood";
import { cn } from "../ui";

export default function BloodGroupPicker({ value, onChange, label = "Blood group" }) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-sm font-medium text-zinc-900">{label}</legend>
      <div className="grid grid-cols-4 gap-2">
        {BLOOD_GROUPS.map((bg) => {
          const selected = value === bg;
          return (
            <button
              key={bg}
              type="button"
              aria-pressed={selected}
              onClick={() => onChange(bg)}
              className={cn(
                "h-10 rounded-lg border text-sm font-semibold transition-colors",
                selected
                  ? "border-brand-600 bg-red-50 text-brand-600"
                  : "border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50"
              )}
            >
              {bg}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
