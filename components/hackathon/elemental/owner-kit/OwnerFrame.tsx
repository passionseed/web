import Image from "next/image";
import type { ReactNode } from "react";

import { trirong } from "@/components/hackathon/elemental/fonts";
import { PassionSeedWordmark } from "@/components/hackathon/PassionSeedWordmark";
import { EL, EL_FONT } from "@/components/hackathon/poster/elemental/brand";
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";

import { Tag } from "./kit-ui";

export { RULE, Tag } from "./kit-ui";

/**
 * The look shared by the owner kit and the owner dashboard: the key plate
 * behind a dark veil, grain, cream Trirong, Space Mono [tags].
 */

const PLATE = "/hackathon/poster/elemental/plate-key-blue.png";

/** overflow-x-clip, not hidden: hidden would make <main> a scroll box and break sticky bars inside it. */
/** `quiet`: a near-solid veil for work pages (the judge desk), so the plate never competes with the text. */
export function OwnerFrame({ tag, children, quiet = false }: { tag: string; children: ReactNode; quiet?: boolean }) {
  return (
    <main className={`${trirong.variable} relative min-h-screen overflow-x-clip`} style={{ backgroundColor: EL.char, color: EL.cream, fontFamily: EL_FONT.display }}>
      {/* The key plate behind a dark veil, then grain, fixed while the page scrolls. */}
      <div className="pointer-events-none fixed inset-0" aria-hidden="true">
        <Image src={PLATE} alt="" fill sizes="100vw" className="object-cover" />
        <div className="absolute inset-0" style={{ backgroundColor: EL.char, opacity: quiet ? 0.95 : 0.82 }} />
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
              <img src="/passion-seed-logo-96.webp" alt="" width={34} height={34} />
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
