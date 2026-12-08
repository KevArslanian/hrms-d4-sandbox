import { describe, expect, it } from "vitest";
import { assertFinalizablePeriod, periodState, previousMonth } from "@/modules/d4/shared/rules";

// 03:00 UTC is 10:00 WIB, the same day in Jakarta.
const at = (day: string) => new Date(`${day}T03:00:00Z`);
const scorecard = (employeeId: string, period: string) => ({ id: `${employeeId}-${period}`, employeeId, period, createdAt: `${period}-28T01:00:00Z` });

describe("open and closed assessment periods (lecturer review, 24 Nov 2026)", () => {
  it("opens the running month and the one before, closes older ones", () => {
    const now = at("2026-11-24");
    expect(periodState("2026-11", now)).toBe("open");
    expect(periodState("2026-10", now)).toBe("open");
    expect(periodState("2026-09", now)).toBe("closed");
    expect(periodState("2026-12", now)).toBe("not-started");
    expect(periodState("2026-08", now)).toBe("before-start");
  });

  it("closes last month on the first day of the next one, in WIB", () => {
    // 30 Nov 17:30 UTC is already 1 Dec 00:30 in Jakarta.
    expect(periodState("2026-10", new Date("2026-11-30T16:30:00Z"))).toBe("open");
    expect(periodState("2026-10", new Date("2026-11-30T17:30:00Z"))).toBe("closed");
  });

  it("crosses the year: in January, December is last month", () => {
    expect(previousMonth("2027-01")).toBe("2026-12");
    expect(periodState("2026-12", at("2027-01-05"))).toBe("open");
    expect(periodState("2026-11", at("2027-01-05"))).toBe("closed");
  });
});

describe("finalizing Daily KPI into a scorecard (decision 8 Dec 2026)", () => {
  const now = at("2026-12-08");
  it("accepts the first scorecard of a closed period, and any first or second one in an open period", () => {
    expect(() => assertFinalizablePeriod([], "A", "2026-09", now)).not.toThrow();
    expect(() => assertFinalizablePeriod([scorecard("B", "2026-09")], "A", "2026-09", now)).not.toThrow();
    expect(() => assertFinalizablePeriod([scorecard("A", "2026-11")], "A", "2026-11", now)).not.toThrow();
  });

  it("refuses a second scorecard of a closed period", () => {
    expect(() => assertFinalizablePeriod([scorecard("A", "2026-10")], "A", "2026-10", now)).toThrow(/sudah ditutup/);
  });

  it("refuses a period not started yet or before D4 starts, scorecard or not", () => {
    expect(() => assertFinalizablePeriod([], "A", "2027-01", now)).toThrow(/belum dimulai/);
    expect(() => assertFinalizablePeriod([], "A", "2026-08", now)).toThrow(/September 2026/);
  });
});
