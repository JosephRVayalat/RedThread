import { describe, expect, it } from "vitest";
import { initials, isDueSoon, isOverdue, relativeTime, shareMessage, toEWKT } from "./format";
import { weeklyCounts } from "./analytics";

const now = new Date("2026-12-13T12:00:00");

describe("format", () => {
  it("relativeTime", () => {
    expect(relativeTime("2026-12-13T17:00:00", now)).toBe("in 5 h");
    expect(relativeTime("2026-12-16T12:00:00", now)).toBe("in 3 days");
    expect(relativeTime("2026-12-12T12:00:00", now)).toBe("1 day ago");
    expect(relativeTime("2026-12-13T12:00:20", now)).toBe("just now");
  });

  it("overdue and due soon", () => {
    expect(isOverdue({ status: "open", required_date: "2026-12-12T00:00:00" }, now)).toBe(true);
    expect(isOverdue({ status: "fulfilled", required_date: "2026-12-12T00:00:00" }, now)).toBe(false);
    expect(isDueSoon({ required_date: "2026-12-13T20:00:00" }, now)).toBe(true);
    expect(isDueSoon({ required_date: "2026-12-15T20:00:00" }, now)).toBe(false);
  });

  it("initials and EWKT", () => {
    expect(initials("  Asha  Mary Kurian ")).toBe("AM");
    expect(initials(undefined)).toBe("");
    expect(toEWKT({ lat: 9.93, lng: 76.26 })).toBe("SRID=4326;POINT(76.26 9.93)");
  });

  it("share message lists what is still needed", () => {
    const text = shareMessage(
      {
        urgency: "urgent",
        blood_group: "B+",
        hospital_name: "City Hospital",
        hospital_address: "MG Road",
        units_required: 3,
        units_fulfilled: 1,
        required_date: "2026-12-14T09:00:00",
        compatible: ["B+", "B-", "O+", "O-"],
      },
      "https://example.org/requests/1"
    );
    expect(text).toMatch(/^URGENT: B\+ blood needed at City Hospital/);
    expect(text).toContain("2 units still needed");
    expect(text).toContain("B+, B-, O+, O-");
    expect(text).toContain("https://example.org/requests/1");
  });
});

describe("weeklyCounts", () => {
  it("buckets by week, oldest first", () => {
    const counts = weeklyCounts(
      ["2026-12-13T08:00:00", "2026-12-08T08:00:00", "2026-12-01T08:00:00", "2025-01-01T00:00:00"],
      4,
      now
    );
    expect(counts.map((c) => c.count)).toEqual([0, 0, 1, 2]);
    expect(counts[3].start.getDay()).toBe(1);
  });
});
