import { Suspense, lazy } from "react";
import { Skeleton } from "../ui";

// Leaflet is the heaviest dependency, so the maps load only when a
// page shows one.
const LazyLocationPicker = lazy(() => import("./LocationPicker"));
const LazyRequestMap = lazy(() => import("./RequestMap"));

export function LocationPicker(props) {
  return (
    <Suspense fallback={<Skeleton className="h-[372px]" />}>
      <LazyLocationPicker {...props} />
    </Suspense>
  );
}

export function RequestMap(props) {
  return (
    <Suspense fallback={<Skeleton className={props.className ?? "h-56"} />}>
      <LazyRequestMap {...props} />
    </Suspense>
  );
}
