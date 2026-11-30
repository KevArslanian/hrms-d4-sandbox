import { afterEach, describe, expect, it, vi } from "vitest";
import { byRecent, lastSavedBy, positionsIn, visibleEmployees } from "@/modules/d4/web/data/selectors";

// Team review (30 Nov 2026): a Department filter still offered every position, and the lists had no "Last updated" order.
async function fixtureSnapshot() {
  vi.stubEnv("NEXT_PUBLIC_D4_FIXTURE_ROLE", "HR");
  vi.resetModules();
  const { createFixtureSource } = await import("@/modules/d4/web/data/fixture-source");
  return createFixtureSource().loadSnapshot();
}
afterEach(() => { vi.unstubAllEnvs(); });

describe("Department narrows Position", () => {
  it("offers only the positions held in the chosen department, and every position without one", async () => {
    const snapshot = await fixtureSnapshot();
    expect(positionsIn(snapshot, "")).toEqual(snapshot.reference.positions);
    const employees = visibleEmployees(snapshot);
    const department = employees.find((item) => item.departmentId)!.departmentId!;
    const held = new Set(employees.filter((item) => item.departmentId === department).map((item) => item.positionId));
    const offered = positionsIn(snapshot, department);
    expect(offered.length).toBeGreaterThan(0);
    expect(offered.length).toBeLessThan(snapshot.reference.positions.length);
    expect(offered.every((item) => held.has(item.id))).toBe(true);
  });
});

describe("Sort by Last updated", () => {
  it("puts the latest save first, a row never saved last, and ties by name", () => {
    const rows = [{ name: "Budi", at: "2026-11-20T02:00:00Z" }, { name: "Ayu", at: undefined }, { name: "Citra", at: "2026-11-29T02:00:00Z" }, { name: "Andi", at: "2026-11-20T02:00:00Z" }];
    expect([...rows].sort(byRecent((row) => row.at, (row) => row.name)).map((row) => row.name)).toEqual(["Citra", "Andi", "Budi", "Ayu"]);
  });

  it("keeps the latest save of each employee across every list it is given", () => {
    const saved = lastSavedBy([{ employeeId: "E1", createdAt: "2026-11-01T00:00:00Z" }], [{ employeeId: "E1", createdAt: "2026-11-03T00:00:00Z" }, { employeeId: "E2", createdAt: "2026-11-02T00:00:00Z" }]);
    expect(Object.fromEntries(saved)).toEqual({ E1: "2026-11-03T00:00:00Z", E2: "2026-11-02T00:00:00Z" });
  });
});
