import { afterEach, describe, expect, it, vi } from "vitest";
import { developmentNeeds, needPeriod, needsTraining, needsWithoutTraining, NO_TRAINING, orgFilters, periodOptions, positionsIn, type Snapshot } from "@/modules/d4/web/data/selectors";
import { developmentRows } from "@/modules/d4/web/features/development/rows";
import { matchesDashboardFilters } from "@/modules/d4/web/features/dashboard/summary";
import { plainText } from "@/modules/d4/shared/text";
import { trainingListNoun } from "@/modules/d4/web/features/training/rows";

async function fixtureSnapshot() {
  vi.stubEnv("NEXT_PUBLIC_D4_FIXTURE_ROLE", "HR");
  vi.resetModules();
  const { createFixtureSource } = await import("@/modules/d4/web/data/fixture-source");
  return createFixtureSource().loadSnapshot();
}
afterEach(() => { vi.useRealTimers(); vi.unstubAllEnvs(); });

const monthsBetween = (newest: string, oldest: string) => {
  const [y1, m1] = newest.split("-").map(Number), [y0, m0] = oldest.split("-").map(Number);
  return (y1 - y0) * 12 + (m1 - m0) + 1;
};

describe("Period filter months (team review 5 Dec 2026)", () => {
  it("is one unbroken run from January of this year to this month, newest first", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-05T03:00:00Z"));
    const months = periodOptions(await fixtureSnapshot());
    expect(months[0] >= "2026-12").toBe(true);
    expect(months).toContain("2026-01");
    expect(months.length).toBe(monthsBetween(months[0], months.at(-1)!));
    expect([...months].sort().reverse()).toEqual(months);
  });

  const withTraining = (snapshot: Snapshot, date: string): Snapshot => {
    const base = snapshot.trainingVersions[0];
    return { ...snapshot, trainingVersions: [...snapshot.trainingVersions, { ...base, id: `T-${date}`, trainingId: `T-${date}`, date }] };
  };

  it("stops at this month on pages whose records cannot lie ahead, and goes back to the earliest record", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-05T03:00:00Z"));
    const snapshot = withTraining(await fixtureSnapshot(), "2027-03-10");
    const months = periodOptions({ ...snapshot, performance: [...snapshot.performance, { ...snapshot.performance[0], id: "P-OLD", period: "2025-11" }] });
    expect(months[0]).toBe("2026-12");
    expect(months.at(-1)).toBe("2025-11");
  });

  it("reaches a planned training up to a year ahead, and ignores a date beyond that", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-05T03:00:00Z"));
    const snapshot = await fixtureSnapshot();
    expect(periodOptions(withTraining(snapshot, "2027-03-10"), 12)[0]).toBe("2027-03");
    // Reviewer case: a boundary date such as 9999-12-31 once ran the month loop for millions of steps.
    const extreme = periodOptions(withTraining(withTraining(snapshot, "2027-03-10"), "9999-12-31"), 12);
    expect(extreme[0]).toBe("2027-03");
    expect(extreme.length).toBe(15);
  });
});

describe("A requirement's period is the month it was raised (team review 5 Dec 2026)", () => {
  it("stays in its first month after a later revision, counted in WIB", async () => {
    const snapshot = await fixtureSnapshot();
    const first = snapshot.developmentVersions[0];
    // 30 Nov 18:00 UTC is 1 Dec 01:00 WIB: the requirement was raised in December.
    const raised = { ...first, needId: "N-WIB", id: "N-WIB-1", revision: 1, createdAt: "2026-11-30T18:00:00Z" };
    const later = { ...raised, id: "N-WIB-2", revision: 2, status: "Planned" as const, createdAt: "2027-01-03T02:00:00Z" };
    const next = { ...snapshot, developmentVersions: [...snapshot.developmentVersions, raised, later] };
    const need = developmentNeeds(next).find((item) => item.needId === "N-WIB")!;
    expect(need.revision).toBe(2);
    expect(needPeriod(next, need)).toBe("2026-12");
    const ids = (period: string) => developmentRows(next, { search: "", department: "", sourceType: "", status: "Planned", period, competency: "", priority: "" }).map((item) => item.needId);
    expect(ids("2026-12")).toContain("N-WIB");
    expect(ids("2027-01")).not.toContain("N-WIB");
  });
});

describe("No training yet, one rule on Training Tracking and the dashboard (team review 5 Dec 2026)", () => {
  it("the dashboard filter keeps the rows the Need training tile counts, whatever their latest training", () => {
    const row = (training: string | undefined, needTraining: number) => ({ employee: { id: "e", employeeId: "e", fullName: "e", positionId: null, departmentId: null }, gap: "Gap", training, needTraining });
    const keep = (item: ReturnType<typeof row>) => matchesDashboardFilters(item, { band: "", competency: "", training: NO_TRAINING });
    expect(keep(row(undefined, 1))).toBe(true);
    expect(keep(row("Completed", 2))).toBe(true);
    expect(keep(row("In Progress", 0))).toBe(false);
    expect(keep(row(undefined, 0))).toBe(false);
  });

  it("a requirement leaves the waiting list once a training is planned, and returns when that training is cancelled", async () => {
    const fixture = await fixtureSnapshot();
    const fresh = { ...fixture.developmentVersions[0], needId: "N-NEW", id: "N-NEW-1", revision: 1, status: "Identified" as const, createdAt: "2026-12-04T01:00:00Z" };
    const snapshot = { ...fixture, developmentVersions: [...fixture.developmentVersions, fresh] };
    const need = developmentNeeds(snapshot).find((item) => item.needId === "N-NEW")!;
    expect(needsTraining(snapshot, need)).toBe(true);
    const base = snapshot.trainingVersions[0];
    const planned = { ...base, id: "T-W1", trainingId: "T-W", revision: 1, employeeId: need.employeeId, developmentNeedId: need.needId, status: "Planned" as const, createdAt: "2026-12-05T01:00:00Z" };
    const withPlan = { ...snapshot, trainingVersions: [...snapshot.trainingVersions, planned] };
    expect(needsTraining(withPlan, need)).toBe(false);
    const cancelled = { ...planned, id: "T-W2", revision: 2, status: "Cancelled" as const, createdAt: "2026-12-05T02:00:00Z" };
    expect(needsTraining({ ...withPlan, trainingVersions: [...withPlan.trainingVersions, cancelled] }, need)).toBe(true);
  });

  it("the rows Training Tracking adds hold only employees the page may show, and none for an employee", async () => {
    const fixture = await fixtureSnapshot();
    const first = fixture.developmentVersions[0];
    const fresh = { ...first, needId: "N-NEW", id: "N-NEW-1", revision: 1, status: "Identified" as const, createdAt: "2026-12-04T01:00:00Z" };
    // A requirement whose employee left the d4_employee view: the Need training tile skips it, so this list does too.
    const ghost = { ...fresh, needId: "N-GHOST", id: "N-GHOST-1", employeeId: "GHOST" };
    const snapshot = { ...fixture, developmentVersions: [...fixture.developmentVersions, fresh, ghost] };
    const ids = needsWithoutTraining(snapshot).map((item) => item.needId);
    expect(ids).toContain("N-NEW");
    expect(ids).not.toContain("N-GHOST");
    expect(needsWithoutTraining({ ...snapshot, role: "EMPLOYEE" })).toEqual([]);
  });
});

describe("Departments and Positions filters (team review 5 Dec 2026)", () => {
  it("picking a department clears a position outside it and keeps one inside it", async () => {
    const snapshot = await fixtureSnapshot();
    const [department, other] = snapshot.reference.departments.filter((item) => positionsIn(snapshot, item.id).length);
    const inside = positionsIn(snapshot, department.id)[0].id;
    const outside = positionsIn(snapshot, other.id).find((item) => !positionsIn(snapshot, department.id).some((p) => p.id === item.id))!.id;
    const pick = (position: string) => {
      let kept = position;
      orgFilters(snapshot, plainText, "", position, () => {}, (value) => { kept = value; }).department.onChange(department.id);
      return kept;
    };
    expect(pick(outside)).toBe("");
    expect(pick(inside)).toBe(inside);
    expect(orgFilters(snapshot, plainText, department.id, "", () => {}, () => {}).position.options.map((item) => item.value)).toEqual(positionsIn(snapshot, department.id).map((item) => item.id));
  });
});

describe("Training Tracking count names what it lists (live check 6 Dec 2026)", () => {
  it("counts trainings, requirements waiting for one, or rows when both are listed", async () => {
    const snapshot = await fixtureSnapshot();
    const training = snapshot.trainingVersions[0], need = snapshot.developmentVersions[0];
    expect(trainingListNoun([training, training])).toBe("trainings");
    expect(trainingListNoun([need, need])).toBe("requirements");
    expect(trainingListNoun([training, need])).toBe("rows");
    expect(trainingListNoun([])).toBe("trainings");
  });
});
