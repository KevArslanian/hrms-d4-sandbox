import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { effectiveRole } from "@/modules/d4/shared/rules";

// The D4 role comes from d4_current_role() in the database, and only HR finalizes Daily KPI and reopens periods.
// '%-MGR' once made the HR Manager a MANAGER, so no HR Manager could finalize (6 Dec 2026). A later migration that
// redefines the function must keep HCC-HR-MGR in the HR list, ahead of the '%-MGR' pattern.
describe("d4_current_role mapping", () => {
  const dir = fileURLToPath(new URL("../../supabase/migrations/", import.meta.url));
  const latest = readdirSync(dir).filter((name) => name.endsWith(".sql")).sort()
    .map((name) => readFileSync(dir + name, "utf8"))
    .filter((sql) => /create or replace function public\.d4_current_role\(\)/.test(sql))
    .at(-1) ?? "";
  const body = latest.slice(latest.indexOf("create or replace function public.d4_current_role()"));
  const branch = (pattern: RegExp) => body.search(pattern);

  it("maps HCC-HR-MGR to HR before any *-MGR becomes MANAGER", () => {
    const hr = branch(/when p\.code in \([^)]*'HCC-HR-MGR'[^)]*\) then 'HR'/);
    const manager = branch(/when p\.code like '%-MGR' then 'MANAGER'/);
    expect(hr).toBeGreaterThan(-1);
    expect(manager).toBeGreaterThan(hr);
  });

  it("keeps POS-HR as HR and directors as MANAGEMENT ahead of *-MGR", () => {
    expect(branch(/'POS-HR'[^)]*\) then 'HR'/)).toBeGreaterThan(-1);
    const management = branch(/when p\.code like 'DIR-%' then 'MANAGEMENT'/);
    expect(management).toBeGreaterThan(-1);
    expect(management).toBeLessThan(branch(/like '%-MGR' then 'MANAGER'/));
  });

  it("still requires an approved registration", () => {
    expect(body).toMatch(/registration_status in \('APPROVED', 'PROVISIONED'\)/);
  });
});

describe("effectiveRole (HR Manager bridge until 20261206120000 is live)", () => {
  it.each([
    ["MANAGER", "HCC-HR-MGR", "HR"],
    ["MANAGER", "FAT-TAX-MGR", "MANAGER"],
    ["MANAGER", null, "MANAGER"],
    ["HR", "HCC-HR-MGR", "HR"],
    ["HR", "POS-HR", "HR"],
    ["EMPLOYEE", "HCC-HR-MGR", "EMPLOYEE"],
    ["MANAGEMENT", "HCC-HR-MGR", "MANAGEMENT"],
  ] as const)("%s with position %s acts as %s", (role, code, expected) => {
    expect(effectiveRole(role, code)).toBe(expected);
  });
});
