import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { formatDateTime } from "@/modules/d4/web/data/selectors";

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
});
