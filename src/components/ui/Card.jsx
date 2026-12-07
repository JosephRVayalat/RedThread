import { cn } from "./cn";

export function Card({ className, ...props }) {
  return <div className={cn("rounded-xl border border-zinc-200 bg-white shadow-sm", className)} {...props} />;
}

// Small stat card: label with a blue icon chip, a big value and a hint line.
export function StatCard({ icon: Icon, label, value, hint, valueClassName }) {
  return (
    <Card className="flex flex-col gap-2 p-5">
      <span className="flex items-center gap-2.5 text-sm text-zinc-500">
        {Icon && (
          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-blue-50">
            <Icon className="h-4 w-4 text-blue-600" aria-hidden="true" />
          </span>
        )}
        {label}
      </span>
      <span className={cn("font-display text-3xl font-semibold", valueClassName)}>{value}</span>
      {hint && <span className="text-xs text-zinc-500">{hint}</span>}
    </Card>
  );
}
