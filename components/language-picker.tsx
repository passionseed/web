"use client";

import { useLanguage } from "@/lib/i18n/language-context";

const LANGUAGES = [
  { id: "en", label: "English" },
  { id: "th", label: "ไทย" },
] as const;

/** The site's chips (components/site/site.css); the page loads that stylesheet. */
export function LanguagePicker() {
  const { language, setLanguage } = useLanguage();
  return (
    <div className="flex gap-2">
      {LANGUAGES.map(({ id, label }) => (
        <button key={id} type="button" lang={id} onClick={() => setLanguage(id)} aria-pressed={language === id} className="site-chip">
          {label}
        </button>
      ))}
    </div>
  );
}
