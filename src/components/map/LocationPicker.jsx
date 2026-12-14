import { useEffect, useRef, useState } from "react";
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from "react-leaflet";
import { Crosshair, Search } from "lucide-react";
import { useDonorLocation } from "../../hooks/useDonorLocation";
import { Button, Input } from "../ui";
import { DEFAULT_CENTER, TILE_ATTRIBUTION, TILE_URL, markerIcon } from "./leaflet";
import { reverseGeocode, searchAddress } from "./geocode";

function ClickToPick({ onPick }) {
  useMapEvents({ click: (e) => onPick({ lat: e.latlng.lat, lng: e.latlng.lng }) });
  return null;
}

function FlyTo({ point }) {
  const map = useMap();
  useEffect(() => {
    if (point) map.flyTo([point.lat, point.lng], Math.max(map.getZoom(), 14), { duration: 0.6 });
  }, [map, point]);
  return null;
}

/**
 * Pick a place by searching an address, clicking the map or using the
 * device's location. value / onChange: { lat, lng, address }.
 */
export default function LocationPicker({ value, onChange, label = "Location" }) {
  const { coords, locating, locate, error: locError } = useDonorLocation();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState(null);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState(null);
  const [flyTarget, setFlyTarget] = useState(null);
  const pickSeq = useRef(0);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  async function pick(point, knownAddress) {
    const seq = ++pickSeq.current;
    setFlyTarget(point);
    onChangeRef.current({ ...point, address: knownAddress ?? "" });
    if (knownAddress) return;
    const address = await reverseGeocode(point.lat, point.lng);
    // Ignore a slow answer for a point the user has since moved away from.
    if (seq === pickSeq.current) onChangeRef.current({ ...point, address });
  }

  // When the device location arrives, drop the pin there.
  useEffect(() => {
    if (coords) pick(coords);
  }, [coords]);

  async function runSearch() {
    const q = query.trim();
    if (q.length < 3) return;
    setSearching(true);
    setSearchError(null);
    try {
      const found = await searchAddress(q);
      setResults(found);
      if (found.length === 0) setSearchError("No places found. Try adding the city.");
    } catch (e) {
      setSearchError(e.message);
    } finally {
      setSearching(false);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium text-zinc-900">{label}</span>
        <button
          type="button"
          onClick={locate}
          disabled={locating}
          className="flex items-center gap-1.5 rounded-md border border-blue-200 bg-white px-2.5 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-50 disabled:opacity-60"
        >
          <Crosshair className="h-3.5 w-3.5" aria-hidden="true" />
          {locating ? "Locating…" : "Use my location"}
        </button>
      </div>

      <div className="relative">
        <div className="flex gap-2">
          <Input
            type="search"
            value={query}
            placeholder="Search an address or place"
            aria-label="Search an address"
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault(); // don't submit the surrounding form
                runSearch();
              }
            }}
          />
          <Button variant="outline" onClick={runSearch} disabled={searching || query.trim().length < 3}>
            <Search className="h-4 w-4" aria-hidden="true" />
            <span className="sr-only sm:not-sr-only">{searching ? "Searching…" : "Search"}</span>
          </Button>
        </div>
        {results?.length > 0 && (
          <ul className="absolute inset-x-0 top-12 z-[1000] overflow-hidden rounded-lg border border-zinc-200 bg-white shadow-lg">
            {results.map((r) => (
              <li key={`${r.lat},${r.lng}`}>
                <button
                  type="button"
                  className="w-full px-3 py-2.5 text-left text-sm hover:bg-blue-50"
                  onClick={() => {
                    setResults(null);
                    pick({ lat: r.lat, lng: r.lng }, r.address);
                  }}
                >
                  {r.address}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <MapContainer
        center={value ? [value.lat, value.lng] : DEFAULT_CENTER}
        zoom={value ? 14 : 4}
        scrollWheelZoom={false}
        className="h-64"
      >
        <TileLayer attribution={TILE_ATTRIBUTION} url={TILE_URL} />
        <ClickToPick onPick={(p) => pick(p)} />
        <FlyTo point={flyTarget} />
        {value && <Marker position={[value.lat, value.lng]} icon={markerIcon} />}
      </MapContainer>

      <Input
        value={value?.address ?? ""}
        disabled={!value}
        onChange={(e) => value && onChange({ ...value, address: e.target.value })}
        aria-label="Address"
        placeholder="Address fills in after you pick a spot (you can edit it)"
      />
      {(searchError || locError) && (
        <p className="text-xs text-red-700" role="alert">
          {searchError ?? `Couldn't get your location (${locError}).`}
        </p>
      )}
      {!searchError && !locError && (
        <p className="text-xs text-zinc-500">Search, tap the map to drop a pin, or use your current location.</p>
      )}
    </div>
  );
}
