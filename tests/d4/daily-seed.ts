import type { KpiDailyEntry } from "@/modules/d4/supabase/types";
import type { D4DataSource } from "@/modules/d4/web/data/source";

/**
 * One stored Daily KPI row. Since 1 Dec 2026 a Performance Review only finalizes these, so every save needs some.
 * Finalizing takes KPI names, weights and targets from the catalog, so only the version, role and scores matter here.
 */
export function dailyEntry(employeeId: string, period: string, day: number, scores: readonly number[],
  { version = "V5.1", roleOrder = 10, createdAt }: { version?: string; roleOrder?: number; createdAt?: string } = {}): KpiDailyEntry {
  const entryDate = `${period}-${String(day).padStart(2, "0")}`;
  const lines = scores.map((raw_score, index) => ({ indicator_order: index + 1, kpi_name: `KPI ${index + 1}`, weight_percent: 0, target: "85", actual: String(raw_score), raw_score, comment: "" }));
  const saved = createdAt ?? `${entryDate}T10:00:00.000Z`;
  return { id: `TEST-DAILY-${employeeId.slice(-2)}-${saved}`, definitionVersion: version, employeeId, entryDate, period, roleOrder, roleName: "Test role", lines, overallScore: null, createdAt: saved };
}

/**
 * Adds Daily KPI rows to a fixture source. It has no setter and createDailyKpi only writes for the signed-in actor, so
 * this pushes into the array loadSnapshot returns: for HR that is the live state createKpiAssessment reads.
 */
export async function seedDaily(source: D4DataSource, entries: readonly KpiDailyEntry[]) {
  const snapshot = await source.loadSnapshot();
  (snapshot.kpiDaily as KpiDailyEntry[]).push(...entries);
}
