import { describe, expect, it } from "vitest";
import {
  BLOOD_GROUPS,
  canGiveTo,
  canReceiveFrom,
  cooldownStatus,
  eligibleBy,
  isCompatible,
  nextEligibleDate,
} from "./blood";

describe("compatibility", () => {
  it("O- gives to everyone, AB+ receives from everyone", () => {
    expect(canGiveTo("O-")).toEqual(BLOOD_GROUPS);
    expect(canReceiveFrom("AB+")).toHaveLength(8);
  });

  it("AB+ gives only to AB+", () => {
    expect(canGiveTo("AB+")).toEqual(["AB+"]);
  });

  it("A+ gives to A+ and AB+", () => {
    expect(canGiveTo("A+")).toEqual(["A+", "AB+"]);
  });

  it("checks pairs", () => {
    expect(isCompatible("O+", "A+")).toBe(true);
    expect(isCompatible("A+", "O+")).toBe(false);
    expect(isCompatible("B-", "AB-")).toBe(true);
  });

  it("every group can receive from itself", () => {
    for (const g of BLOOD_GROUPS) expect(isCompatible(g, g)).toBe(true);
  });
});

describe("donation cooldown", () => {
  const today = new Date(2026, 11, 13);

  it("never donated means eligible", () => {
    expect(cooldownStatus(null, today)).toMatchObject({ eligible: true, daysLeft: 0, nextDate: null });
  });

  it("counts days left after a donation", () => {
    const s = cooldownStatus("2026-12-03", today);
    expect(s.eligible).toBe(false);
    expect(s.daysLeft).toBe(80);
    expect(s.nextDate).toEqual(new Date(2027, 2, 3));
    expect(s.progress).toBeCloseTo(10 / 90);
  });

  it("is eligible exactly on the next date", () => {
    expect(nextEligibleDate("2026-09-14")).toEqual(today);
    expect(cooldownStatus("2026-09-14", today).eligible).toBe(true);
  });

  it("checks eligibility against the date blood is needed", () => {
    expect(eligibleBy("2026-12-01", "2027-02-20T10:00:00")).toBe(false);
    expect(eligibleBy("2026-12-01", "2027-03-01T10:00:00")).toBe(true);
    expect(eligibleBy(null, "2026-12-14T10:00:00")).toBe(true);
  });
});
