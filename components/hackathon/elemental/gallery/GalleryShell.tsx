import Link from "next/link";
import type { ReactNode } from "react";

import { trirong } from "@/components/hackathon/elemental/fonts";
import { ELEMENT_CHAPTERS, type ElementKey } from "@/components/hackathon/elemental/media";
import { EL, EL_FONT } from "@/components/hackathon/poster/elemental/brand";
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { ELEMENT_EMOJI } from "@/lib/hackathon/elemental/boards-overview";

/** The gallery's cream ground, wider than the form pages so the grid has room. */
export function GalleryShell({ children }: { children: ReactNode }) {
  return (
    <div className={trirong.variable}>
      <main
        className="min-h-[100dvh] px-4 py-10 sm:px-8 sm:py-14"
        style={{ backgroundColor: EL.cream, color: EL.ink, fontFamily: EL_FONT.body }}
      >
        <div className="mx-auto max-w-5xl space-y-8">{children}</div>
      </main>
    </div>
  );
}

export function Eyebrow() {
  return (
    <Link
      href="/hackathon/elemental"
      className="text-xs uppercase tracking-[0.2em] underline-offset-4 hover:underline"
      style={{ fontFamily: EL_FONT.mono, color: EL.inkSoft }}
    >
      {ELEMENTAL.series} · {ELEMENTAL.edition}
    </Link>
  );
}

export function elementColor(key: ElementKey | null): string {
  return (key && ELEMENT_CHAPTERS.find((c) => c.key === key)?.color) || EL.smoke;
}

export function elementTh(key: ElementKey | null): string | null {
  return key ? (ELEMENTAL.elements.find((e) => e.key === key)?.th ?? null) : null;
}

/** "🔥 ไฟ", for a card or a heading. */
export function ElementTag({ element }: { element: ElementKey | null }) {
  if (!element) return null;
  return (
    <span
      className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-sm font-semibold"
      style={{ backgroundColor: `${elementColor(element)}26`, color: EL.ink }}
    >
      <span aria-hidden="true">{ELEMENT_EMOJI[element]}</span>
      {elementTh(element)}
    </span>
  );
}

/** "ทีม X", without doubling a name that already starts with ทีม. */
export function teamLabel(name: string): string {
  return /^ทีม/.test(name.trim()) ? name.trim() : `ทีม ${name.trim()}`;
}
