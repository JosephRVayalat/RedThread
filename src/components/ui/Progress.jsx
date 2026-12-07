import { cn } from "./cn";

export function Progress({ value, urgent = false, className }) {
  const pct = Math.max(0, Math.min(100, value));
  return (
    <div className={cn("h-1.5 w-full overflow-hidden rounded-full bg-zinc-100", className)}>
      <div
        className={cn("h-full rounded-full transition-all", urgent ? "bg-red-600" : "bg-blue-600")}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}
