import Link from "next/link";
import type { ReactNode } from "react";

import { trirong } from "@/components/hackathon/elemental/fonts";
import { ELEMENT_CHAPTERS, KEY_VISUAL_MEDIA, type ElementKey } from "@/components/hackathon/elemental/media";
import { EL, EL_FONT, EL_GROUND } from "@/components/hackathon/poster/elemental/brand";
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";

/**
 * Look A, "night exhibition" (Angpao, 2026-12-10): the landing's dark ground,
 * its river photo at the top, Trirong titles and Space Mono [ tags ].
 */
export function GalleryShell({ children }: { children: ReactNode }) {
  return (
    <div className={trirong.variable}>
      <main className="min-h-[100dvh]" style={{ backgroundColor: EL_GROUND.bg, color: EL_GROUND.text, fontFamily: EL_FONT.body }}>
        {children}
      </main>
    </div>
  );
}

export const mono = { fontFamily: EL_FONT.mono } as const;
export const display = { fontFamily: EL_FONT.display, fontWeight: 300 } as const;

/** The top of the gallery: the calm river photo fading into the dark ground. */
export function GalleryHero({ count }: { count: number }) {
  return (
    <header className="relative overflow-hidden">
      {/* eslint-disable-next-line @next/next/no-img-element -- the landing's own scene photo */}
      <img src={KEY_VISUAL_MEDIA.scenePoster} alt="" className="absolute inset-0 h-full w-full object-cover opacity-60" />
      <div className="absolute inset-0" style={{ background: `linear-gradient(180deg, ${EL_GROUND.bg}33 0%, ${EL_GROUND.bg}99 55%, ${EL_GROUND.bg} 100%)` }} />
      <div className="relative mx-auto max-w-6xl px-4 pb-10 pt-8 sm:px-8 sm:pb-14 sm:pt-12">
        <Link href="/hackathon/elemental" className="text-xs uppercase tracking-[0.2em] underline-offset-4 hover:underline" style={{ ...mono, color: EL_GROUND.secondary }}>
          ← {ELEMENTAL.series} · {ELEMENTAL.edition}
        </Link>
        <p className="mt-16 text-xs tracking-[0.2em] sm:mt-24" style={{ ...mono, color: EL.flameCore }}>
          [ GALLERY ] // {ELEMENTAL.slug.split("-").pop()}
        </p>
        <h1 className="mt-2 leading-[0.95]" style={display}>
          <span className="block text-6xl sm:text-8xl">ผลงาน</span>
          <span className="block text-5xl italic sm:text-7xl">Elemental</span>
        </h1>
        <p className="mt-5 max-w-xl text-[17px] leading-relaxed" style={{ color: EL_GROUND.secondary }}>
          ผลงานของทีมที่แก้ปัญหาสิ่งแวดล้อมตามธาตุ น้ำ ดิน ลม ไฟ และอีเธอร์
        </p>
        {count > 0 && (
          <p className="mt-3 text-xs tracking-[0.15em]" style={{ ...mono, color: EL_GROUND.fine }}>
            [ {count} {count === 1 ? "ENTRY" : "ENTRIES"} ]
          </p>
        )}
      </div>
    </header>
  );
}

export function elementColor(key: ElementKey | null): string {
  return (key && ELEMENT_CHAPTERS.find((c) => c.key === key)?.color) || EL.smoke;
}

export function elementTh(key: ElementKey | null): string | null {
  return key ? (ELEMENTAL.elements.find((e) => e.key === key)?.th ?? null) : null;
}

export function elementEn(key: ElementKey | null): string | null {
  return key ? (ELEMENTAL.elements.find((e) => e.key === key)?.en.toUpperCase() ?? null) : null;
}

/** "[ 04 ] // FIRE · ไฟ" in the element's colour. */
export function ElementTag({ element, n }: { element: ElementKey | null; n?: string }) {
  return (
    <span className="text-xs tracking-[0.12em]" style={{ ...mono, color: element ? elementColor(element) : EL_GROUND.fine }}>
      {n && `[ ${n} ] `}
      {element ? `// ${elementEn(element)} · ${elementTh(element)}` : "// ELEMENTAL"}
    </span>
  );
}

/** "ทีม X", without doubling a name that already starts with ทีม. */
export function teamLabel(name: string): string {
  return /^ทีม/.test(name.trim()) ? name.trim() : `ทีม ${name.trim()}`;
}

/** Catalogue numbers, "01" upward. */
export function catalogueNo(i: number): string {
  return String(i + 1).padStart(2, "0");
}
