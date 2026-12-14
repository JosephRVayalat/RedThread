const DAY = 86_400_000;
const HOUR = 3_600_000;

export function formatDate(value, opts = {}) {
  if (!value) return "";
  return new Date(value).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric", ...opts });
}

export function formatDateTime(value) {
  if (!value) return "";
  return new Date(value).toLocaleString(undefined, {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
}

/** "in 5 h", "in 3 days", "2 days ago", "just now" */
export function relativeTime(value, now = new Date()) {
  const diff = new Date(value) - now;
  const abs = Math.abs(diff);
  let text;
  if (abs < 60_000) return "just now";
  if (abs < HOUR) text = `${Math.round(abs / 60_000)} min`;
  else if (abs < DAY) text = `${Math.round(abs / HOUR)} h`;
  else {
    const days = Math.round(abs / DAY);
    text = `${days} ${days === 1 ? "day" : "days"}`;
  }
  return diff > 0 ? `in ${text}` : `${text} ago`;
}

/** An open request whose required date has passed. */
export function isOverdue(request, now = new Date()) {
  return request.status === "open" && new Date(request.required_date) < now;
}

/** Needed within the next 24 hours. */
export function isDueSoon(request, now = new Date()) {
  const t = new Date(request.required_date) - now;
  return t >= 0 && t < DAY;
}

export function initials(name) {
  return (name ?? "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");
}

/** PostGIS accepts this text form for GEOGRAPHY columns. */
export function toEWKT({ lat, lng }) {
  return `SRID=4326;POINT(${lng} ${lat})`;
}

export function directionsUrl(lat, lng) {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
}

export function pluralize(n, one, many = `${one}s`) {
  return `${n} ${n === 1 ? one : many}`;
}

/** Text for sharing a request on WhatsApp, SMS and the like. */
export function shareMessage(request, url) {
  const remaining = Math.max(0, request.units_required - (request.units_fulfilled ?? 0));
  const lines = [
    `${request.urgency === "urgent" ? "URGENT: " : ""}${request.blood_group} blood needed at ${request.hospital_name}`,
    request.hospital_address,
    `${pluralize(remaining, "unit")} still needed, by ${formatDateTime(request.required_date)}.`,
    `Donors who can help: ${request.compatible.join(", ")}.`,
    `Pledge on RedThread: ${url}`,
  ];
  return lines.filter(Boolean).join("\n");
}
