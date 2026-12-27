import type { CSSProperties, ReactNode } from "react";

import { ELEMENT_CHAPTERS, KEY_VISUAL_MEDIA, type ElementKey } from "@/components/hackathon/elemental/media";
import { ELEMENT_ICON_COLOR } from "@/components/hackathon/poster/elemental/element-icons";
import { EL, EL_FONT, EL_GROUND as G } from "@/components/hackathon/poster/elemental/brand";
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";

/**
 * Shared pieces of the certificate page: the landing's dark ground ("night
 * exhibition", like the gallery), Trirong titles, Space Mono [ tags ], and
 * flameCore as the one action colour (never light text on flame, brand.ts).
 */

export const mono: CSSProperties = { fontFamily: EL_FONT.mono };
export const display: CSSProperties = { fontFamily: EL_FONT.display, fontWeight: 200 };

export function accent(element: ElementKey | null): string {
  return element ? ELEMENT_ICON_COLOR[element] : EL.flameCore;
}

export function elementPhoto(element: ElementKey | null): string {
  return (element && ELEMENT_CHAPTERS.find((c) => c.key === element)?.before) || KEY_VISUAL_MEDIA.scenePoster;
}

export function elementWords(element: ElementKey | null): { th: string; en: string } | null {
  const e = element ? ELEMENTAL.elements.find((x) => x.key === element) : null;
  return e ? { th: `ธาตุ${e.th}`, en: e.en.toUpperCase() } : null;
}

export function Tag({ children, color = G.fine, className = "" }: { children: ReactNode; color?: string; className?: string }) {
  return (
    <p className={`text-[12px] uppercase tracking-[0.18em] ${className}`} style={{ ...mono, color }}>
      {children}
    </p>
  );
}

const buttonBase =
  "inline-flex min-h-[52px] items-center justify-center gap-2 rounded-full px-6 text-[16px] font-semibold transition-[transform,background-color,opacity] duration-150 active:scale-[0.98] disabled:opacity-60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2";

export function primaryButton(full = true): { className: string; style: CSSProperties } {
  return {
    className: `${buttonBase} ${full ? "w-full" : ""}`,
    style: { backgroundColor: G.action, color: G.actionInk, outlineColor: G.focus },
  };
}

export function ghostButton(full = true): { className: string; style: CSSProperties } {
  return {
    className: `${buttonBase} ${full ? "w-full" : ""}`,
    style: { boxShadow: `inset 0 0 0 1px ${G.outline}`, color: G.text, outlineColor: G.focus },
  };
}

/** The page: the dark ground, the body font, room for a sticky bar at the foot. */
export function CertificateShell({ children }: { children: ReactNode }) {
  return (
    <main className="min-h-[100dvh] overflow-x-clip" style={{ backgroundColor: G.bg, color: G.text, fontFamily: EL_FONT.body }} lang="th">
      {children}
    </main>
  );
}

/** The calm photo at the head of the page, fading into the ground. */
export function PhotoHead({ element, children, tall }: { element: ElementKey | null; children: ReactNode; tall?: boolean }) {
  return (
    <header className={`relative isolate overflow-hidden ${tall ? "min-h-[62dvh]" : ""}`}>
      {/* eslint-disable-next-line @next/next/no-img-element -- the landing's own scene photo */}
      <img src={elementPhoto(element)} alt="" className="absolute inset-0 -z-10 h-full w-full object-cover opacity-70" style={{ filter: "saturate(0.75)" }} />
      <div
        className="absolute inset-0 -z-10"
        style={{ background: `linear-gradient(180deg, ${G.bg}b3 0%, ${G.bg}40 30%, ${G.bg}cc 75%, ${G.bg} 100%)` }}
        aria-hidden="true"
      />
      <div className="mx-auto w-full max-w-xl px-4 pb-8 pt-6 sm:px-6">{children}</div>
    </header>
  );
}

export function TopLink() {
  return (
    <a href="/hackathon/elemental/home" className="inline-flex min-h-[44px] items-center text-[12px] uppercase tracking-[0.18em] underline-offset-4 hover:underline" style={{ ...mono, color: G.secondary }}>
      ← {ELEMENTAL.series} · {ELEMENTAL.edition}
    </a>
  );
}
