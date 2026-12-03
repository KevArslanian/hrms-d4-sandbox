import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { TextAreaField, TextField } from "../../modules/d4/web/ui/forms";

const noop = () => {};
const html = (element: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(element);
const describedIds = (markup: string, tag: "input" | "textarea") => (markup.match(new RegExp(`<${tag}[^>]*aria-describedby="([^"]+)"`))?.[1] ?? "").split(" ").filter(Boolean);
const hasId = (markup: string, id: string) => markup.includes(`id="${id}"`);

describe("character counter on limited text fields (lecturer, 1 Dec 2026)", () => {
  it("a TextField with a limit shows length/max and describes the field with it even without a helper", () => {
    const markup = html(createElement(TextField, { label: "Training / activity", maxLength: 200, value: "abc", onChange: noop }));
    expect(markup).toContain(">3/200<");
    expect(markup).toContain('data-testid="input-training-activity-count"');
    const ids = describedIds(markup, "input");
    expect(ids).toHaveLength(1);
    expect(ids[0]).toMatch(/-count$/);
    expect(hasId(markup, ids[0])).toBe(true);
  });

  it("a TextField without a limit shows no counter", () => {
    const markup = html(createElement(TextField, { label: "PIC", value: "Rina", onChange: noop }));
    expect(markup).not.toContain("-count");
    expect(describedIds(markup, "input")).toEqual([]);
  });

  it("the counter stays beside an error and both describe the field", () => {
    const markup = html(createElement(TextField, { label: "Reference", maxLength: 500, value: "", error: "Reference wajib diisi.", onChange: noop }));
    expect(markup).toContain("Reference wajib diisi.");
    expect(markup).toContain(">0/500<");
    const ids = describedIds(markup, "input");
    expect(ids.map((id) => id.replace(/^.*-/, ""))).toEqual(["message", "count"]);
    ids.forEach((id) => expect(hasId(markup, id)).toBe(true));
  });

  it("a TextAreaField without maxLength counts against the 2000 server limit of notes", () => {
    const markup = html(createElement(TextAreaField, { label: "Notes", value: "x".repeat(2000), onChange: noop }));
    expect(markup).toContain(">2000/2000<");
    expect(markup).toContain('maxLength="2000"');
  });
});
