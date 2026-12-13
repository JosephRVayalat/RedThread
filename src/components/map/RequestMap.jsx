import { MapContainer, Marker, TileLayer } from "react-leaflet";
import { TILE_ATTRIBUTION, TILE_URL, markerIcon } from "./leaflet";

// Read-only map with one pin, e.g. a hospital.
export default function RequestMap({ lat, lng, className = "h-56" }) {
  return (
    <MapContainer center={[lat, lng]} zoom={14} scrollWheelZoom={false} className={className}>
      <TileLayer attribution={TILE_ATTRIBUTION} url={TILE_URL} />
      <Marker position={[lat, lng]} icon={markerIcon} />
    </MapContainer>
  );
}
