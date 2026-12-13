import { useState } from "react";
import { BLOOD_GROUPS, canGiveTo, canReceiveFrom } from "../../lib/blood";
import { cn } from "../ui";

function Chips({ groups, highlight, dark }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {BLOOD_GROUPS.map((g) => {
        const on = groups.includes(g);
        return (
          <span
            key={g}
            className={cn(
              "flex h-7 min-w-[2.5rem] items-center justify-center rounded-md px-1.5 text-xs font-semibold transition-colors",
              on && g === highlight
                ? dark
                  ? "bg-red-500/50 text-white"
                  : "bg-brand-600 text-white"
                : on
                  ? dark
                    ? "bg-red-500/20 text-red-200 ring-1 ring-red-400/40"
                    : "bg-red-50 text-brand-600 ring-1 ring-red-200"
                  : dark
                    ? "text-zinc-600"
                    : "text-zinc-300"
            )}
          >
            {g}
          </span>
        );
      })}
    </div>
  );
}

/**
 * Who a blood group can give to and receive from. Pass `group` to fix
 * it (e.g. the donor's own group); leave it out for a picker.
 */
export default function CompatibilityGuide({ group: fixedGroup, dark = false, className }) {
  const [picked, setPicked] = useState("O-");
  const group = fixedGroup ?? picked;
  const gives = canGiveTo(group);
  const muted = dark ? "text-zinc-400" : "text-zinc-500";

  return (
    <div className={cn("flex flex-col gap-4", className)}>
      {!fixedGroup && (
        <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Blood group">
          {BLOOD_GROUPS.map((g) => (
            <button
              key={g}
              type="button"
              role="radio"
              aria-checked={g === picked}
              onClick={() => setPicked(g)}
              className={cn(
                "h-8 min-w-[2.75rem] rounded-md border px-2 text-xs font-semibold transition-colors",
                g === picked
                  ? "border-blue-400 bg-blue-500/20 text-blue-100"
                  : dark
                    ? "border-zinc-700 text-zinc-300 hover:border-zinc-500"
                    : "border-zinc-200 text-zinc-700 hover:bg-zinc-50"
              )}
            >
              {g}
            </button>
          ))}
        </div>
      )}
      <div className="flex flex-col gap-1.5">
        <span className={cn("text-xs font-medium uppercase tracking-wide", muted)}>
          {group} can give to{gives.length === 8 ? " everyone" : ""}
        </span>
        <Chips groups={gives} highlight={group} dark={dark} />
      </div>
      <div className="flex flex-col gap-1.5">
        <span className={cn("text-xs font-medium uppercase tracking-wide", muted)}>{group} can receive from</span>
        <Chips groups={canReceiveFrom(group)} highlight={group} dark={dark} />
      </div>
    </div>
  );
}
