import { describe, expect, it } from "vitest";
import { pageWindow } from "@/modules/d4/web/ui/DataTable";

// Load test: 1000 rows = 100 pages; the footer shows a handful of buttons, never all of them.
describe("pageWindow", () => {
  // Christa's reference of 4 Dec 2026: five pages around the current one, then first and last behind gaps.
  it("shows five pages around the current one, first and last with gaps", () => {
    expect(pageWindow(1, 24)).toEqual([1, 2, 3, 4, 5, "gap", 24]);
    expect(pageWindow(50, 100)).toEqual([1, "gap", 48, 49, 50, 51, 52, "gap", 100]);
    expect(pageWindow(100, 100)).toEqual([1, "gap", 96, 97, 98, 99, 100]);
    expect(pageWindow(3, 100)).toEqual([1, 2, 3, 4, 5, "gap", 100]);
  });
  it("lists every page when there are few", () => {
    expect(pageWindow(2, 3)).toEqual([1, 2, 3]);
    expect(pageWindow(1, 1)).toEqual([1]);
    expect(pageWindow(1, 5)).toEqual([1, 2, 3, 4, 5]);
  });
  // D4-UI-01: a gap that would hide exactly one page shows that page instead of "…".
  it("never hides a single page behind a gap", () => {
    expect(pageWindow(1, 7)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(pageWindow(4, 7)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(pageWindow(5, 100)).toEqual([1, 2, 3, 4, 5, 6, 7, "gap", 100]);
  });
  // Phones show the current page ±1 so 36 px buttons fit 375 px.
  it("narrows to the current page ±1 on a phone", () => {
    expect(pageWindow(13, 25, 1)).toEqual([1, "gap", 12, 13, 14, "gap", 25]);
    expect(pageWindow(1, 25, 1)).toEqual([1, 2, 3, "gap", 25]);
    expect(pageWindow(25, 25, 1)).toEqual([1, "gap", 23, 24, 25]);
    expect(pageWindow(4, 25, 1)).toEqual([1, 2, 3, 4, 5, "gap", 25]);
  });
});
