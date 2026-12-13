import { Card } from "./Card";
import { cn } from "./cn";

export function EmptyState({ icon: Icon, title, children, action, className }) {
  return (
    <Card className={cn("flex flex-col items-center gap-2 px-6 py-12 text-center", className)}>
      {Icon && (
        <span className="mb-1 flex h-11 w-11 items-center justify-center rounded-full bg-blue-50">
          <Icon className="h-5 w-5 text-blue-600" aria-hidden="true" />
        </span>
      )}
      <p className="font-medium text-zinc-900">{title}</p>
      {children && <p className="max-w-sm text-sm text-zinc-500">{children}</p>}
      {action && <div className="mt-3">{action}</div>}
    </Card>
  );
}

export function Skeleton({ className }) {
  return <div className={cn("animate-pulse rounded-xl bg-zinc-200/70", className)} />;
}
