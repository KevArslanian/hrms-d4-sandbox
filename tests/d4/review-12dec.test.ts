import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { formatDateTime } from "@/modules/d4/web/data/selectors";
import { employeeCrumbs } from "@/modules/d4/web/ui/layout";

const files = (dir: string): string[] => readdirSync(dir).flatMap((name) => {
  const path = join(dir, name);
  return statSync(path).isDirectory() ? files(path) : /\.tsx$/.test(name) ? [path] : [];
});
const sources = files("modules/d4/web").map((path) => ({ path, source: readFileSync(path, "utf8") }));

// Every History page: a crumb moved to its own line would otherwise drop out of the check below without failing it.
const HISTORY_PAGES = ["CompetencyPages.tsx", "DailyKpiPages.tsx", "DevelopmentPages.tsx", "PerformancePages.tsx", "TrainingPages.tsx"];

// Lecturer review, 12 Dec 2026 (recordings "New Recording 8" and "Kost Mbahe").
describe("lecturer review 12 Dec 2026", () => {
  it("never uses the browser's own suggestion popup, which draws a dark list and an arrow on a typed field", () => {
    expect(sources.filter(({ source }) => /<datalist|\slist=["{]/.test(source)).map(({ path }) => path)).toEqual([]);
  });

  it("has no Back arrow on detail headers: the breadcrumb is the way back", () => {
    expect(sources.filter(({ source }) => /<DetailHeader[^>]*backHref/.test(source)).map(({ path }) => path)).toEqual([]);
  });

  it("links the level above every History page, which the Back arrow used to open", () => {
    const history = sources.flatMap(({ path, source }) => [...source.matchAll(/<DetailHeader crumbs=\{(\[.*?\])\}/g)].map((match) => ({ path, crumbs: match[1] })))
      .filter(({ crumbs }) => /t\("History"\) \}\]$/.test(crumbs));
    expect(history.map(({ path }) => path.split("/").at(-1))).toEqual(HISTORY_PAGES);
    expect(history.filter(({ crumbs }) => !crumbs.split("{ label: ").at(-2)?.includes("href:")).map(({ path }) => path)).toEqual([]);
  });

  it("shows a save time to the second", () => {
    expect(formatDateTime("2026-12-12T09:05:07.000Z")).toMatch(/, \d{2}:\d{2}:07$/);
  });

  it("keeps an employee's own Detail level a link while team lists become My Performance once", () => {
    const crumbs = employeeCrumbs([{ label: "HRMS" }, { label: "Development", href: "/development" }, { label: "Detail", href: "/development/N1" }, { label: "History" }], "My Performance");
    expect(crumbs).toEqual([{ label: "HRMS" }, { label: "My Performance", href: "/dashboard" }, { label: "Detail", href: "/development/N1" }, { label: "History" }]);
    expect(employeeCrumbs([{ label: "HRMS" }, { label: "People Dashboard", href: "/dashboard" }, { label: "Performance Review", href: "/performance" }, { label: "History" }], "My Performance").map((c) => c.label)).toEqual(["HRMS", "My Performance", "History"]);
    expect(employeeCrumbs([{ label: "HRMS" }, { label: "Daily KPI", href: "/daily-kpi" }, { label: "Entries" }], "My Performance").map((c) => c.href)).toEqual([undefined, "/daily-kpi", undefined]);
  });

  it("gives every breadcrumb link the 36 px click area D4 sets for controls, since it is now the only way back", () => {
    const layout = sources.find(({ path }) => path.endsWith("ui/layout.tsx"))!.source;
    expect(layout.slice(layout.indexOf("export function Breadcrumb"), layout.indexOf("</nav>"))).toMatch(/<Link[^]*?className="[^"]*\bmin-h-9\b/);
  });

  it("pages every People Dashboard dialog list with the table footer (13 Dec 2026)", () => {
    const tiles = sources.find(({ path }) => path.endsWith("dashboard/SummaryTiles.tsx"))!.source;
    const dashboard = sources.find(({ path }) => path.endsWith("dashboard/DashboardPages.tsx"))!.source;
    expect(tiles.match(/<PagedList /g)?.length).toBe(4);
    expect(dashboard).not.toMatch(/peopleFor\.targets\.map\(/);
    expect(tiles.match(/\{rows\.map\(/g) ?? []).toEqual([]);
    expect(tiles.match(/members\.(notReviewed|invalid|reviewed)\.map\(/g) ?? []).toEqual([]);
  });

  // Delta, 13 Dec 2026: in ID mode forms still read Development Requirement or Training. A label written straight into
  // the markup skips the dictionary test, so look for one here. The menu labels are translated where they render.
  it("writes no English feature name straight into a label, title, header or element text", () => {
    const raw = /(label|title|header|placeholder|what|kind)(=|: )["`][^"`]*\b(Training|Requirement|Development|Retraining|Performance Review|Daily KPI|Competency Gap)\b|>[^<>{}]*\b(Training|Requirement|Development|Retraining)\b[^<>{}]*</;
    const found = sources.filter(({ path }) => !path.endsWith("ui/AppShell.tsx"))
      .flatMap(({ path, source }) => source.split("\n").filter((line) => raw.test(line) && !line.trim().startsWith("//")).map((line) => `${path}: ${line.trim().slice(0, 80)}`));
    expect(found).toEqual([]);
  });

  it("dates every Performance Review history entry by its save time", () => {
    const performance = sources.find(({ path }) => path.endsWith("performance/PerformancePages.tsx"))!.source;
    expect(performance).not.toMatch(/date: [^\n]*formatDate\(item\.evaluationDate/);
    const profile = readFileSync("modules/d4/web/features/dashboard/summary.ts", "utf8");
    expect(profile.slice(profile.indexOf("scorecardsOf(snapshot, employeeId)"))).toMatch(/^[^]*?date: formatDateTime\(item\.createdAt/);
  });
});
