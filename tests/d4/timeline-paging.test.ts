import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Timeline } from "../../modules/d4/web/ui/layout";

const entries = (count: number) => Array.from({ length: count }, (_, index) => ({ id: `e${index + 1}`, date: "13 Des 2026, 10:00:00", title: `Entry ${index + 1}`, actor: "HR" }));
const items = (markup: string) => markup.match(/data-testid="timeline-e\d+"/g)?.length ?? 0;

describe("history timeline pages like every other list (live profile reached 104 entries, 13 Dec 2026)", () => {
  it("shows 10 of 104 entries with the shared footer", () => {
    const markup = renderToStaticMarkup(createElement(Timeline, { entries: entries(104), empty: "" }));
    expect(items(markup)).toBe(10);
    expect(markup).toContain('data-testid="history-list-table-count"');
  });

  it("one page plus one row still pages", () => {
    expect(items(renderToStaticMarkup(createElement(Timeline, { entries: entries(11), empty: "" })))).toBe(10);
  });

  it("a timeline inside an outer paged list shows every entry and no footer of its own", () => {
    const markup = renderToStaticMarkup(createElement(Timeline, { entries: entries(12), empty: "", paged: false }));
    expect(items(markup)).toBe(12);
    expect(markup).not.toContain("table-count");
  });
});
