// Blood group rules shared by the whole app. The database has the same
// rules (get_compatible_donors and donation_interval_days in the
// migrations); keep the two in step.

export const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

// Recipient group -> donor groups that can safely give to it (red cells).
export const RECEIVES_FROM = {
  "A+": ["A+", "A-", "O+", "O-"],
  "A-": ["A-", "O-"],
  "B+": ["B+", "B-", "O+", "O-"],
  "B-": ["B-", "O-"],
  "AB+": ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"],
  "AB-": ["AB-", "A-", "B-", "O-"],
  "O+": ["O+", "O-"],
  "O-": ["O-"],
};

/** Groups a donor of `group` can give to. */
export function canGiveTo(group) {
  return BLOOD_GROUPS.filter((recipient) => RECEIVES_FROM[recipient].includes(group));
}

/** Groups a patient of `group` can receive from. */
export function canReceiveFrom(group) {
  return RECEIVES_FROM[group] ?? [];
}

export function isCompatible(donorGroup, recipientGroup) {
  return canReceiveFrom(recipientGroup).includes(donorGroup);
}

// Days between whole-blood donations. Matches donation_interval_days()
// in supabase/migrations/20261213000000_donor_lifecycle.sql.
export const DONATION_INTERVAL_DAYS = 90;

/** Parses "YYYY-MM-DD" (a Postgres DATE) as a local calendar date. */
export function parseDate(value) {
  if (!value) return null;
  if (value instanceof Date) return new Date(value.getFullYear(), value.getMonth(), value.getDate());
  const [y, m, d] = String(value).slice(0, 10).split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(date, days) {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

/** The first day a donor can give again, or null if they never have. */
export function nextEligibleDate(lastDonatedAt, interval = DONATION_INTERVAL_DAYS) {
  const last = parseDate(lastDonatedAt);
  return last ? addDays(last, interval) : null;
}

/**
 * Where a donor stands on `today`:
 * { eligible, nextDate, daysLeft, progress } where progress runs 0..1
 * through the cooldown (1 when eligible).
 */
export function cooldownStatus(lastDonatedAt, today = new Date(), interval = DONATION_INTERVAL_DAYS) {
  const next = nextEligibleDate(lastDonatedAt, interval);
  if (!next) return { eligible: true, nextDate: null, daysLeft: 0, progress: 1 };
  const day = parseDate(today);
  const daysLeft = Math.max(0, Math.round((next - day) / 86_400_000));
  return {
    eligible: daysLeft === 0,
    nextDate: next,
    daysLeft,
    progress: Math.min(1, Math.max(0, (interval - daysLeft) / interval)),
  };
}

/** Can the donor give by the time `requiredDate` comes round? */
export function eligibleBy(lastDonatedAt, requiredDate, interval = DONATION_INTERVAL_DAYS) {
  const next = nextEligibleDate(lastDonatedAt, interval);
  return !next || next <= parseDate(new Date(requiredDate));
}
