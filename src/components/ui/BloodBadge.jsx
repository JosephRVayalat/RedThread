import { cn } from "./cn";

const SIZES = {
  sm: "h-10 w-10 text-sm rounded-lg",
  md: "h-14 w-14 text-lg rounded-xl",
  lg: "h-16 w-16 text-xl rounded-2xl",
};

// The red tile with a blood group in it, used across the app.
export function BloodBadge({ group, size = "md", muted = false, className }) {
  return (
    <span
      className={cn(
        "flex flex-none items-center justify-center font-display font-bold",
        muted ? "bg-zinc-100 text-zinc-500" : "bg-red-50 text-brand-600",
        SIZES[size],
        className
      )}
    >
      {group}
    </span>
  );
}
