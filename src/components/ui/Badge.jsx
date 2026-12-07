import { cn } from "./cn";

// tone: urgent | routine | blood | success | warning | neutral | info
const TONES = {
  urgent: "border-red-200 bg-red-50 text-red-700",
  routine: "border-blue-200 bg-blue-50 text-blue-700",
  info: "border-blue-200 bg-blue-50 text-blue-700",
  blood: "border-transparent bg-red-50 text-brand-600",
  success: "border-green-200 bg-green-50 text-green-700",
  warning: "border-amber-200 bg-amber-50 text-amber-700",
  neutral: "border-zinc-200 bg-zinc-100 text-zinc-600",
};

export function Badge({ tone = "neutral", className, ...props }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-semibold capitalize",
        TONES[tone],
        className
      )}
      {...props}
    />
  );
}

export const REQUEST_STATUS_TONE = { open: "info", fulfilled: "success", cancelled: "neutral" };
export const PLEDGE_STATUS_TONE = { willing: "warning", confirmed: "info", completed: "success", cancelled: "neutral" };
