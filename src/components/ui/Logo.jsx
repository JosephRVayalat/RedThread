import { Droplet } from "lucide-react";
import { cn } from "./cn";

export function Logo({ dark = false, className }) {
  return (
    <span className={cn("flex items-center gap-2.5 font-display text-base font-bold", dark ? "text-white" : "text-zinc-900", className)}>
      <span className="flex h-7 w-7 items-center justify-center rounded-md bg-brand-600">
        <Droplet className="h-4 w-4 fill-white text-white" aria-hidden="true" />
      </span>
      <span>
        <span className={dark ? "text-red-400" : "text-brand-600"}>Red</span>Thread
      </span>
    </span>
  );
}
