import { afterEach, describe, expect, it, vi } from "vitest";
import { d4ReferenceFixture } from "@/modules/d4/shared/fixtures";
import { ownRecords } from "@/modules/d4/server/snapshot";
import { toD3Feedback } from "@/modules/d4/supabase/repository";
import { feedbackOf } from "@/modules/d4/web/features/dashboard/D3FeedbackCard";

const ALFA = "d4000000-0000-4000-8000-000000000009";
const D3_ALFA = "d3000000-0000-4000-8000-000000000001";
const D3_HR = "d3000000-0000-4000-8000-000000000002";
const D3_NO_ACCOUNT = "d3000000-0000-4000-8000-000000000003";

const row = (id: number, employeeId: string, extra: Record<string, unknown> = {}) => ({
  id, employee_id: employeeId, given_by: D3_HR, date: "2026-12-01", title: "Judul", feedback_type: "APPRECIATION", category: "OTHER",
  feedback_text: "Isi", follow_up_text: "", target_date: null, follow_up_status: "NEW", progress_note: "", created_at: "2026-12-01T08:00:00Z", ...extra,
});

async function fixtureAs(role: "HR" | "MANAGER" | "MANAGEMENT" | "EMPLOYEE") {
  vi.stubEnv("NEXT_PUBLIC_D4_FIXTURE_ROLE", role);
  vi.resetModules();
  const { createFixtureSource } = await import("@/modules/d4/web/data/fixture-source");
  return createFixtureSource().loadSnapshot();
}
afterEach(() => { vi.unstubAllEnvs(); });

// R12-10, Delta 13 Dec 2026: D3's notes about an employee are shown in D4, read only.
describe("D3 notes shown in D4", () => {
  it("links a D3 employee to the D4 account through D3's own source table and drops notes of people without a D4 account", () => {
    const notes = toD3Feedback({
      feedback: [row(1, D3_ALFA), row(2, D3_NO_ACCOUNT)],
      links: [{ b2_register_id: ALFA, employee_id: D3_ALFA }],
      people: [{ id: D3_HR, full_name: "Mrs. Maya" }],
    }, d4ReferenceFixture);
    expect(notes).toEqual([expect.objectContaining({ id: "1", employeeId: ALFA, givenBy: "Mrs. Maya", followUp: null, progressNote: null })]);
  });

  it("leaves the writer empty when the viewer may not read the writer's D3 profile, and keeps the notes undefined when D3 could not be read", () => {
    const notes = toD3Feedback({ feedback: [row(1, D3_ALFA)], links: [{ b2_register_id: ALFA, employee_id: D3_ALFA }], people: [] }, d4ReferenceFixture);
    expect(notes?.[0].givenBy).toBeNull();
    expect(toD3Feedback(undefined, d4ReferenceFixture)).toBeUndefined();
  });

  it("orders an employee's notes newest first by date, then by save time", () => {
    const note = (id: string, date: string, createdAt: string) => ({ id, employeeId: ALFA, givenBy: null, date, type: "APPRECIATION", category: null, title: null, text: "", followUp: null, targetDate: null, followUpStatus: null, progressNote: null, createdAt });
    const shown = feedbackOf({ d3Feedback: [note("a", "2026-11-01", "2026-11-01T01:00:00Z"), note("b", "2026-12-01", "2026-12-01T01:00:00Z"), note("c", "2026-12-01", "2026-12-01T09:00:00Z")] }, ALFA);
    expect(shown.map((item) => item.id)).toEqual(["c", "b", "a"]);
  });

  it("follows D3's read rules in the preview: HR all, an employee their own, a manager and Management none", async () => {
    const hr = await fixtureAs("HR");
    expect(new Set(hr.d3Feedback?.map((item) => item.employeeId)).size).toBeGreaterThan(1);
    const employee = await fixtureAs("EMPLOYEE");
    expect(employee.d3Feedback?.length).toBeGreaterThan(0);
    expect(employee.d3Feedback?.every((item) => item.employeeId === employee.actorEmployeeId)).toBe(true);
    expect((await fixtureAs("MANAGER")).d3Feedback).toEqual([]);
    expect((await fixtureAs("MANAGEMENT")).d3Feedback).toEqual([]);
  });

  it("keeps an employee to their own D3 notes on the server too, whatever role the account has in D3", async () => {
    const hr = await fixtureAs("HR");
    const asEmployee = ownRecords({ ...hr, role: "EMPLOYEE", actorEmployeeId: ALFA });
    expect(asEmployee.d3Feedback?.length).toBeGreaterThan(0);
    expect(asEmployee.d3Feedback?.every((item) => item.employeeId === ALFA)).toBe(true);
  });

  it("passes the account's D3 role along so the card can explain an empty list", async () => {
    expect((await fixtureAs("MANAGEMENT")).d3Role).toBe("MANAGEMENT");
    expect(toD3Feedback({ feedback: [], links: [], people: [], role: null }, d4ReferenceFixture)).toEqual([]);
  });

  it("matches an employee's own notes through their own D3 access row when D3 hides their source link", () => {
    const notes = toD3Feedback({ feedback: [row(1, D3_ALFA), row(2, D3_NO_ACCOUNT)], links: [], people: [], role: "EMPLOYEE", ownD3Id: D3_ALFA }, d4ReferenceFixture, ALFA);
    expect(notes?.map((item) => [item.id, item.employeeId])).toEqual([["1", ALFA]]);
  });
});
