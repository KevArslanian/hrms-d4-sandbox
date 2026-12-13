import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { AREAS, DICTIONARY } from "@/modules/d4/web/i18n/dictionary";
import { sourceText, translator } from "@/modules/d4/web/i18n/LanguageProvider";
import { plainText } from "@/modules/d4/shared/text";

const files = (dir: string): string[] => readdirSync(dir).flatMap((name) => {
  const path = join(dir, name);
  return statSync(path).isDirectory() ? files(path) : /\.tsx?$/.test(name) ? [path] : [];
});
const sources = [...files("modules/d4/web"), ...files("modules/d4/shared")].filter((path) => !path.includes("/i18n/dictionary/"));
const unescape = (text: string) => text.replace(/\\(["\\])/g, "$1");
// Every literal handed to t(...), msg(...) or a DataTable noun: the key fallback would hide a missing entry on screen.
const used = sources.flatMap((path) => {
  const source = readFileSync(path, "utf8");
  return [...source.matchAll(/\b(?:t|msg)\(\s*"((?:[^"\\]|\\.)*)"/g), ...source.matchAll(/\bnoun="([^"]+)"/g)].map((match) => ({ path, text: unescape(match[1]) }));
});
const placeholders = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort();

describe("D4 language dictionary", () => {
  it("has an entry for every text the screens translate", () => {
    expect(used.filter(({ text }) => !DICTIONARY[text]).map(({ path, text }) => `${path}: ${text}`)).toEqual([]);
  });

  it("keeps each text in one feature file", () => {
    const seen = new Map<string, string>();
    const twice: string[] = [];
    for (const [area, entries] of Object.entries(AREAS)) for (const text of Object.keys(entries)) {
      if (seen.has(text)) twice.push(`${text} (${seen.get(text)}, ${area})`);
      seen.set(text, area);
    }
    expect(twice).toEqual([]);
  });

  it("gives every entry a translation with the same placeholders", () => {
    const wrong = Object.entries(DICTIONARY).filter(([text, entry]) => (!entry.en && !entry.id)
      || [entry.en, entry.id, entry.enOne].some((value) => value !== undefined && placeholders(value).join() !== placeholders(text).join()));
    expect(wrong.map(([text]) => text)).toEqual([]);
  });

  it("falls back to the source text and fills placeholders", () => {
    expect(translator("en")("No such text {n}", { n: 3 })).toBe("No such text 3");
    expect(plainText("Showing {first} of {total}", { first: 1, total: 2 })).toBe("Showing 1 of 2");
    expect(plainText.language).toBeNull();
  });

  // Lecturer (24 Nov 2026): statuses and results did not follow the toggle. The stored value stays the key.
  it("translates status words in Indonesian and keeps them in English", () => {
    const id = translator("id"), en = translator("en");
    expect(["Completed", "In Progress", "Planned", "Not Passed", "Met", "Insufficient Data"].map((word) => id(word))).toEqual(["Selesai", "Berjalan", "Direncanakan", "Tidak Lulus", "Terpenuhi", "Data Belum Cukup"]);
    // Daily KPI team badges, passed to StatusBadge as values rather than t() literals (29 Nov 2026).
    expect(["No entries", "Filled"].map((word) => id(word))).toEqual(["Belum ada entri", "Sudah diisi"]);
    // The Status column holds badges only (8 Dec 2026): the finalized mark and the High streak are badges too.
    expect(["Reviewed by HR", "Tinggi 3 hari berturut-turut"].map((word) => id(word))).toEqual(["Sudah dinilai HR", "Tinggi 3 hari berturut-turut"]);
    expect(["Reviewed by HR", "Tinggi 3 hari berturut-turut"].map((word) => en(word))).toEqual(["Reviewed by HR", "High 3 days in a row"]);
    // Dashboard alert titles name a status the way its badge shows it, not in English beside "Kinerja Rendah" (29 Nov 2026).
    expect(["Daily KPI Under Performance 3 hari", "Completed, gap masih terbuka"].map((title) => id(title))).toEqual(["KPI Harian Kinerja Rendah 3 hari", "Selesai, gap masih terbuka"]);
    // Alert destinations: the Training notice and the scorecard legend use the badge words too (29 Nov 2026).
    expect(id("Di bawah {under} Under Performance, {under}–{high} Average Performance, di atas {high} High Performance.", { under: 80, high: 85 })).toBe("Di bawah 80 Kinerja Rendah, 80–85 Kinerja Rata-rata, di atas 85 Kinerja Tinggi.");
    expect(id("Kategori Under / Average / High berlaku mulai scorecard skala 1–100 (V6, Nov 2026).")).toBe("Kategori Rendah / Rata-rata / Tinggi berlaku mulai scorecard skala 1–100 (V6, Nov 2026).");
    expect(id("Hasil Not Passed wajib ditindaklanjuti HR: Retraining, atau Other follow-up (coaching, rotasi, eskalasi ke atasan) dengan catatan.")).toMatch(/^Hasil Tidak Lulus wajib/);
    expect(en("Completed")).toBe("Completed");
  });

  // User (30 Nov 2026): Indonesian sentences on Training and Development still named statuses and the Update Progress
  // decisions in English, while the badges and radio options beside them were Indonesian.
  it("keeps English status and decision words out of Indonesian texts", () => {
    const english = /\b(Completed|In Progress|Planned|Cancelled|Passed|Not Passed|Met|Meets requirement|Retraining|Other follow-up|Decide later|Gap closed|Gap still open|[Rr]eassessment)\b/;
    const mixed = Object.entries(DICTIONARY).map(([key, entry]) => (entry.id ?? key).replace(/\{\w+\}/g, "")).filter((text) => english.test(text));
    expect(mixed).toEqual([]);
    const id = translator("id");
    expect(["Gap closed: Meets requirement", "Gap still open: Retraining", "Decide later", "Other follow-up"].map((label) => id(label)))
      .toEqual(["Gap tertutup: Memenuhi persyaratan", "Gap masih terbuka: Pelatihan ulang", "Putuskan nanti", "Tindak lanjut lain"]);
    expect(translator("en")("Other follow-up")).toBe("Other follow-up");
  });

  // Christa and Rahita (5 Dec 2026): the buttons that open the training form read "Buat Training" in some places and
  // "Tambah Training" in others, while the form itself is titled Tambah Training.
  it("labels every way into the training form like the form title", () => {
    const create = Object.entries(DICTIONARY).filter(([key, entry]) => [key, entry.id, entry.en].some((text) => /^(Create|Buat) (re)?training/i.test(text ?? "")));
    expect(create).toEqual([]);
    const id = translator("id");
    expect([id("Add Training"), id("Add Retraining")]).toEqual(["Tambah Pelatihan", "Tambah Pelatihan Ulang"]);
  });

  // User (13 Dec 2026): with ID chosen, forms still read "Tambah Development Requirement" while the menu said Kebutuhan
  // Pengembangan. Indonesian texts use the menu names, Pelatihan for training, and kebutuhan or persyaratan for requirement.
  // Scorecard stays: it is the name of the client's template (KPI_Scorecard V5.1).
  it("keeps English feature words out of Indonesian texts", () => {
    const english = /\b(development|requirements?|trainings?|retraining|tracking|performance review|competency gap|daily kpi|people dashboard|compiled score)\b|\bdev\./i;
    const shown = Object.entries(DICTIONARY).map(([key, entry]) => entry.id ?? (entry.en ? key : undefined)).filter((text): text is string => Boolean(text));
    expect(shown.map((text) => text.replace(/\{\w+\}/g, "")).filter((text) => english.test(text))).toEqual([]);
    expect(translator("id")("Add Development Requirement")).toBe("Tambah Kebutuhan Pengembangan");
  });

  it("uses the English singular for a count of one", () => {
    const en = translator("en");
    expect(en("{count} pegawai belum punya kategori.", { count: 1 })).toBe("1 employee has no category yet.");
    expect(en("{count} pegawai belum punya kategori.", { count: 2 })).toBe("2 employees have no category yet.");
    expect(translator("id")("{count} saved reviews", { count: 1 })).toBe("1 penilaian tersimpan");
    expect(en("Showing {first}–{last} of {total} {noun}", { first: 1, last: 1, total: 1, noun: en("employees", { count: 1 }) })).toBe("Showing 1–1 of 1 employee");
  });
});

describe("Module names follow the language toggle (user request, 6 Dec 2026)", () => {
  const names = { "People Dashboard": "Dasbor Karyawan", "Performance Review": "Penilaian Kinerja", "Daily KPI": "KPI Harian", "Competency Gap": "Kesenjangan Kompetensi", "Development Requirement": "Kebutuhan Pengembangan", "Training Tracking": "Pemantauan Pelatihan" };

  it("shows the Indonesian name in ID and the English name in EN", () => {
    for (const [en, id] of Object.entries(names)) {
      expect(translator("id")(en)).toBe(id);
      expect(translator("en")(en)).toBe(en);
    }
  });

  it("maps every Indonesian name back to the English one, so testids built from labels do not change", () => {
    for (const [en, id] of Object.entries(names)) expect(sourceText(id)).toBe(en);
  });

  it("counts working days in the singular when there is one", () => {
    const en = translator("en");
    expect(en("Days filled (of {count} working days)", { count: 1 })).toBe("Days filled (of 1 working day)");
    expect(en("Days filled (of {count} working days)", { count: 4 })).toBe("Days filled (of 4 working days)");
    expect(translator("id")("Days filled (of {count} working days)", { count: 4 })).toBe("Hari terisi (dari 4 hari kerja)");
  });
});
