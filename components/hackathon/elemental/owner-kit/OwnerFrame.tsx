import Image from "next/image";
import type { ReactNode } from "react";

import { trirong } from "@/components/hackathon/elemental/fonts";
import { PassionSeedWordmark } from "@/components/hackathon/PassionSeedWordmark";
import { EL, EL_FONT } from "@/components/hackathon/poster/elemental/brand";
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";

/**
 * The look shared by the owner kit and the owner dashboard: the key plate
 * behind a dark veil, grain, cream Trirong, Space Mono [tags].
 */

const PLATE = "/hackathon/poster/elemental/plate-key-blue.png";
export const RULE = "1px solid rgba(243,239,230,0.28)";

export function Tag({ children, color }: { children: ReactNode; color?: string }) {
  return <span style={{ fontFamily: EL_FONT.mono, fontSize: 14, color: color ?? EL.creamSoft }}>[{children}]</span>;
}

export function Section({ id, tag, title, sub, children, accent }: { id?: string; tag: string; title: string; sub?: string; children: ReactNode; accent: string }) {
  return (
    <section id={id} className="mt-16 scroll-mt-6 sm:mt-20">
      <Tag color={accent}>{tag}</Tag>
      <h2 className="mt-2 text-[38px] leading-[1.2] sm:text-[52px]" style={{ fontFamily: EL_FONT.display, fontWeight: 200 }}>
        {title}
      </h2>
      {sub && (
        <p className="mt-2 text-[18px] leading-[1.55] sm:text-[21px]" style={{ fontWeight: 300, color: EL.creamSoft }}>
          {sub}
        </p>
      )}
      <div className="mt-7">{children}</div>
    </section>
  );
}

export function OwnerFrame({ tag, children }: { tag: string; children: ReactNode }) {
  return (
    <main className={`${trirong.variable} relative min-h-screen overflow-x-hidden`} style={{ backgroundColor: EL.char, color: EL.cream, fontFamily: EL_FONT.display }}>
      {/* The key plate behind a dark veil, then grain, fixed while the page scrolls. */}
      <div className="pointer-events-none fixed inset-0" aria-hidden="true">
        <Image src={PLATE} alt="" fill sizes="100vw" className="object-cover" />
        <div className="absolute inset-0" style={{ backgroundColor: EL.char, opacity: 0.82 }} />
        <svg className="absolute inset-0 h-full w-full" style={{ opacity: 0.16, mixBlendMode: "screen" }}>
          <filter id="owner-kit-grain">
            <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="7" />
            <feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 1.4 -0.5" />
          </filter>
          <rect width="100%" height="100%" filter="url(#owner-kit-grain)" />
        </svg>
      </div>

      <div className="relative mx-auto max-w-[920px] px-5 pb-24 pt-8 sm:px-10 sm:pt-12">
        <header className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-3 sm:gap-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/hackathon/HackLogo.png" alt={ELEMENTAL.series} width={90} height={36} className="h-7 w-auto sm:h-9" style={{ filter: "brightness(0) invert(1)", opacity: 0.9 }} />
            <span style={{ fontFamily: EL_FONT.mono, color: EL.creamSoft }}>×</span>
            <span className="flex items-center gap-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/passion-seed-logo.png" alt="" width={34} height={34} />
              <PassionSeedWordmark height={19} />
            </span>
          </span>
          <span className="whitespace-nowrap">
            <Tag>{tag}</Tag>
          </span>
        </header>
        {children}
      </div>
    </main>
  );
}
