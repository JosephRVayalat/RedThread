/** Monday 00:00 of the week containing `date`, local time. */
export function startOfWeek(date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d;
}

/**
 * Counts timestamps per week for the last `weeks` weeks, oldest first.
 * Returns [{ start: Date, count }].
 */
export function weeklyCounts(timestamps, weeks = 12, now = new Date()) {
  const thisWeek = startOfWeek(now);
  const buckets = Array.from({ length: weeks }, (_, i) => {
    const start = new Date(thisWeek);
    start.setDate(start.getDate() - (weeks - 1 - i) * 7);
    return { start, count: 0 };
  });
  const first = buckets[0].start;
  for (const t of timestamps) {
    if (!t) continue;
    const d = new Date(t);
    if (d < first || d > now) continue;
    const idx = Math.floor((startOfWeek(d) - first) / (7 * 86_400_000) + 0.5);
    if (buckets[idx]) buckets[idx].count += 1;
  }
  return buckets;
}
