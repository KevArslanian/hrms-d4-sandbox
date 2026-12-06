import { afterEach, describe, expect, it, vi } from "vitest";
import { assertNoDuplicateTraining, trainingSessionKey } from "@/modules/d4/shared/rules";
import type { TrainingVersion } from "@/modules/d4/training/types";
import { groupSessions, isNeedRow, isSessionRow, sessionMembers, sessionPeople, trainingListNoun } from "@/modules/d4/web/features/training/rows";

async function fixtureSnapshot() {
  vi.stubEnv("NEXT_PUBLIC_D4_FIXTURE_ROLE", "HR");
  vi.resetModules();
  const { createFixtureSource } = await import("@/modules/d4/web/data/fixture-source");
  return createFixtureSource().loadSnapshot();
}
afterEach(() => { vi.unstubAllEnvs(); });

const training = (base: TrainingVersion, id: string, activity: string, date: string, extra: Partial<TrainingVersion> = {}): TrainingVersion =>
  ({ ...base, id: `${id}-1`, trainingId: id, employeeId: `E-${id}`, developmentNeedId: `N-${id}`, activity, date, ...extra });

describe("A training session is the same activity on the same date (user, 6 Dec 2026)", () => {
  it("ignores case and extra spaces, and a different date is another session", () => {
    expect(trainingSessionKey({ activity: "  Excel   Lanjutan ", date: "2027-01-12" })).toBe(trainingSessionKey({ activity: "excel lanjutan", date: "2027-01-12" }));
    expect(trainingSessionKey({ activity: "Excel Lanjutan", date: "2027-01-12" })).not.toBe(trainingSessionKey({ activity: "Excel Lanjutan", date: "2027-01-13" }));
  });

  it("refuses the same requirement twice on one session, also when the name differs only in spacing", () => {
    const existing = [{ developmentNeedId: "N1", activity: "Excel Lanjutan", date: "2027-01-12", status: "Planned" as const }];
    expect(() => assertNoDuplicateTraining(existing, "N1", "excel  lanjutan", "2027-01-12")).toThrow();
    expect(() => assertNoDuplicateTraining(existing, "N2", "Excel Lanjutan", "2027-01-12")).not.toThrow();
    expect(() => assertNoDuplicateTraining([{ ...existing[0], status: "Cancelled" }], "N1", "Excel Lanjutan", "2027-01-12")).not.toThrow();
  });
});

describe("Training Tracking groups a session into one row", () => {
  it("keeps a session of one as a plain row, and groups two or more, whatever their status", async () => {
    const base = (await fixtureSnapshot()).trainingVersions[0];
    const rows = groupSessions([
      training(base, "A", "Excel Lanjutan", "2027-01-12"),
      training(base, "B", "excel lanjutan ", "2027-01-12", { status: "Cancelled" }),
      training(base, "C", "Excel Lanjutan", "2027-02-01"),
      training(base, "D", "K3 Dasar", "2027-01-12"),
    ]);
    expect(rows).toHaveLength(3);
    const session = rows.find(isSessionRow)!;
    expect(session.members.map((item) => item.trainingId)).toEqual(["A", "B"]);
    expect(session.activity).toBe("Excel Lanjutan");
    expect(rows.filter((row) => !isSessionRow(row)).map((row) => (row as TrainingVersion).trainingId)).toEqual(["C", "D"]);
  });

  it("puts 40 participants of one session on a single row", async () => {
    const base = (await fixtureSnapshot()).trainingVersions[0];
    const many = Array.from({ length: 40 }, (_, index) => training(base, `T${index}`, "Field Agent Onboarding", "2027-03-01"));
    const rows = groupSessions(many);
    expect(rows).toHaveLength(1);
    expect(isSessionRow(rows[0]) && rows[0].members).toHaveLength(40);
  });

  it("tells a session, a training and a waiting requirement apart, and counts a session as a training", async () => {
    const snapshot = await fixtureSnapshot();
    const base = snapshot.trainingVersions[0], need = snapshot.developmentVersions[0];
    const [session] = groupSessions([training(base, "A", "X", "2027-01-12"), training(base, "B", "X", "2027-01-12")]);
    expect(isSessionRow(session) && !isNeedRow(session)).toBe(true);
    expect(isNeedRow(need) && !isSessionRow(need)).toBe(true);
    expect(!isNeedRow(base) && !isSessionRow(base)).toBe(true);
    // A session row holds several trainings, so the count names rows, not trainings (review 6 Dec 2026).
    expect(trainingListNoun([session, base])).toBe("rows");
    expect(trainingListNoun([base])).toBe("trainings");
    expect(trainingListNoun([session, need])).toBe("rows");
  });

  it("keeps one employee on one training for two requirements as plain rows, and counts people, not trainings", async () => {
    const base = (await fixtureSnapshot()).trainingVersions[0];
    const twice = [training(base, "A", "X", "2027-01-12", { employeeId: "E-1" }), training(base, "B", "X", "2027-01-12", { employeeId: "E-1" })];
    expect(groupSessions(twice).some(isSessionRow)).toBe(false);
    const [session] = groupSessions([...twice, training(base, "C", "X", "2027-01-12", { employeeId: "E-2" })]);
    expect(isSessionRow(session) && session.members).toHaveLength(3);
    expect(isSessionRow(session) && sessionPeople(session.members)).toBe(2);
  });

  it("finds every participant of a session from any one of them", async () => {
    const base = (await fixtureSnapshot()).trainingVersions[0];
    const all = [training(base, "A", "X", "2027-01-12"), training(base, "B", " x", "2027-01-12"), training(base, "C", "X", "2027-01-13")];
    expect(sessionMembers(all, all[1]).map((item) => item.trainingId)).toEqual(["A", "B"]);
  });
});
