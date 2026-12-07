import { cn } from "./cn";

const CONTROL =
  "h-10 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-transparent";

export function Input({ className, ...props }) {
  return <input className={cn(CONTROL, className)} {...props} />;
}

export function Select({ className, ...props }) {
  return <select className={cn(CONTROL, className)} {...props} />;
}

// Label wrapping its control, so clicking the text focuses the field.
export function Field({ label, className, children }) {
  return (
    <label className={cn("flex flex-col gap-1.5 text-sm font-medium text-zinc-900", className)}>
      {label}
      {children}
    </label>
  );
}
