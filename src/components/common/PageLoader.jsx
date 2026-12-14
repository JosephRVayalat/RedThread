import { Droplet } from "lucide-react";

export function PageLoader() {
  return (
    <div className="flex h-[60vh] items-center justify-center" role="status" aria-label="Loading">
      <Droplet className="h-7 w-7 animate-pulse fill-red-100 text-brand-600" aria-hidden="true" />
    </div>
  );
}
