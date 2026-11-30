"use client";

import type { Language } from "../../shared/text";
import { cx } from "../ui/primitives";
import { useLanguage } from "./LanguageProvider";

// Each language names itself, so someone who cannot read the current one still finds theirs.
const OPTIONS: { value: Language; label: string; name: string }[] = [
  { value: "en", label: "EN", name: "English" },
  { value: "id", label: "ID", name: "Bahasa Indonesia" },
];

/** EN | ID switch in the header, the same two choices as D3's LanguageToggle. */
export function LanguageToggle() {
  const { language, setLanguage, t } = useLanguage();
  // Group site andima-hrms-pi (30 Nov 2026): a 68 x 30 px pill, the chosen language dark and bold on a white pill, Poppins
  // 12 px as on its buttons. The unchosen one uses ink-2, 6.9:1 on the grey track.
  return <div role="group" aria-label={t("Language")} data-testid="language-toggle" className="flex shrink-0 items-center rounded-full border border-line bg-slate-100 p-0.5">
    {OPTIONS.map((option) => <button key={option.value} type="button" lang={option.value} data-testid={`btn-language-${option.value}`}
      aria-pressed={language === option.value} aria-label={`${option.label}, ${option.name}`} title={option.name} onClick={() => setLanguage(option.value)}
      className={cx("inline-flex h-6 w-[31px] items-center justify-center rounded-full font-display text-xs transition-colors focus-visible:outline-2 focus-visible:outline-primary-500",
        language === option.value ? "bg-white font-bold text-ink shadow-sm" : "font-semibold text-ink-2 hover:text-ink")}>{option.label}</button>)}
  </div>;
}
