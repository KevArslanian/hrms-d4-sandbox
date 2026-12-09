import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// 7 Dec 2026: an action is a button (Button, ButtonLink or buttonClass), never underlined text. "Sudah difinalisasi"
// as blue text under a status badge read as a status, not a link. Breadcrumbs and titles or names in ink that link to
// their own detail page may underline on hover only: they are content, not actions.
describe("no text links as actions in modules/d4/web", () => {
  const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true })
    .flatMap((entry) => entry.isDirectory() ? files(join(dir, entry.name)) : entry.name.endsWith(".tsx") ? [join(dir, entry.name)] : []);
  const strings = files("modules/d4/web").flatMap((file) => readFileSync(file, "utf8").split("\n")
    .flatMap((line, index) => (line.match(/"[^"]*"|'[^']*'|`[^`]*`/g) ?? []).map((value) => ({ value, at: `${file}:${index + 1}` }))));

  it("has no blue text that underlines on hover", () => {
    expect(strings.filter(({ value }) => /(?<![:\w-])text-primary-\d+\b/.test(value) && /\bhover:underline\b/.test(value)).map(({ at }) => at)).toEqual([]);
  });

  it("has no permanently underlined text", () => {
    // "underline" alone, not hover:underline, no-underline or underline-offset-*
    expect(strings.filter(({ value }) => /(?<![:\w-])underline(?![\w-])/.test(value)).map(({ at }) => at)).toEqual([]);
  });
});
