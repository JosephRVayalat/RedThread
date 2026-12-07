import { useState } from "react";
import { MapContainer, TileLayer, Marker, useMapEvents } from "react-leaflet";
import L from "leaflet";
import { Crosshair } from "lucide-react";
import { useDonorLocation } from "../../hooks/useDonorLocation";


const markerIcon = new L.Icon({
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
});

function ClickHandler({ onPick }) {
  useMapEvents({
    click(e) {
      onPick({ lat: e.latlng.lat, lng: e.latlng.lng });
    },
  });
  return null;
}
export default function LocationPicker({ value, onChange }) {
  const [address, setAddress] = useState(value?.address ?? "");
  const { coords, locating, locate } = useDonorLocation();

  async function reverseGeocode(lat, lng) {
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`
      );
      const data = await res.json();
      return data.display_name ?? "";
    } catch {
      return "";
    }
  }

  async function handlePick({ lat, lng }) {
    const resolvedAddress = await reverseGeocode(lat, lng);
    setAddress(resolvedAddress);
    onChange({ lat, lng, address: resolvedAddress });
  }

  async function handleUseMyLocation() {
    locate();
  }

  // When the geolocation hook resolves, pick that point too.
  if (coords && (!value || value.lat !== coords.lat)) {
    handlePick(coords);
  }

  const center = value ? [value.lat, value.lng] : [20.5937, 78.9629]; // default: India centroid

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium text-zinc-900">Location</span>
        <button
          type="button"
          onClick={handleUseMyLocation}
          disabled={locating}
          className="flex items-center gap-1.5 rounded-md border border-blue-200 bg-white px-2.5 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-50 disabled:opacity-60"
        >
          <Crosshair className="h-3.5 w-3.5" aria-hidden="true" />
          {locating ? "Locating…" : "Use my location"}
        </button>
      </div>

      <MapContainer center={center} zoom={value ? 13 : 4} scrollWheelZoom={true}>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <ClickHandler onPick={handlePick} />
        {value && <Marker position={[value.lat, value.lng]} icon={markerIcon} />}
      </MapContainer>

      <input
        type="text"
        value={address}
        onChange={(e) => {
          setAddress(e.target.value);
          if (value) onChange({ ...value, address: e.target.value });
        }}
        aria-label="Address"
        placeholder="Formatted address (auto-filled, editable)"
        className="h-10 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm placeholder:text-zinc-400 focus:border-transparent focus:outline-none focus:ring-2 focus:ring-blue-600"
      />
      <p className="text-xs text-zinc-500">Click the map to drop a pin, or use your current location.</p>
    </div>
  );
}
