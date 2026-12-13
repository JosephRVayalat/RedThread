// OpenStreetMap Nominatim. Its usage policy allows searches the user
// asks for (not search-as-you-type), at most one request a second.
const BASE = "https://nominatim.openstreetmap.org";

export async function reverseGeocode(lat, lng) {
  try {
    const res = await fetch(`${BASE}/reverse?format=jsonv2&lat=${lat}&lon=${lng}`);
    if (!res.ok) return "";
    const data = await res.json();
    return data.display_name ?? "";
  } catch {
    return "";
  }
}

export async function searchAddress(query) {
  const res = await fetch(`${BASE}/search?format=jsonv2&limit=5&q=${encodeURIComponent(query)}`);
  if (!res.ok) throw new Error("Address search is unavailable right now.");
  const data = await res.json();
  return data.map((r) => ({ lat: Number(r.lat), lng: Number(r.lon), address: r.display_name }));
}
