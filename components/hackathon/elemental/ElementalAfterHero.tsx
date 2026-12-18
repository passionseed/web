import type { CSSProperties, ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";

import { EL, EL_FONT, EL_GROUND } from "@/components/hackathon/poster/elemental/brand";
import { ELEMENTAL, thaiDayRange } from "@/components/hackathon/poster/elemental/facts";
import { formatThaiDate } from "@/lib/content/shift-cohort";

import { trirong } from "./fonts";
import { GlyphTitle } from "./GlyphTitle";
import { KEY_VISUAL_MEDIA } from "./media";
import { PARTICIPANT_HOME_PATH, PARTICIPANT_SIGNIN_LABEL } from "./participant-path";
import { Arrow } from "./share/Arrow";

const GALLERY = "/hackathon/elemental/gallery";
const RULE = `1px solid ${EL_GROUND.rule}`;

/** EL.cream at 92%, as on the landing: ink stays readable over the sky. */
const SCRIM = "rgba(243,239,230,0.92)";

function FactTag({ children }: { children: string }) {
  return (
    <p className="text-[13px]" style={{ fontFamily: EL_FONT.body, color: EL_GROUND.secondary }}>
      <span style={{ fontFamily: EL_FONT.mono, opacity: 0.7 }}>[ </span>
      {children}
      <span style={{ fontFamily: EL_FONT.mono, opacity: 0.7 }}> ]</span>
    </p>
  );
}

function Fact({ tag, value, sub, className = "" }: { tag: string; value: ReactNode; sub: ReactNode; className?: string }) {
  return (
    <div className={`px-5 py-3.5 sm:px-8 sm:py-5 ${className}`}>
      <FactTag>{tag}</FactTag>
      <p className="mt-1 text-[20px] sm:text-2xl" style={{ fontFamily: EL_FONT.display, fontWeight: 300, color: EL_GROUND.number }}>
        {value}
      </p>
      <p className="mt-0.5 text-[14px] leading-[1.45]" style={{ fontFamily: EL_FONT.body, color: EL_GROUND.secondary }}>
        {sub}
      </p>
    </div>
  );
}

/**
 * The Elemental landing's look after the event: the valley, the pixel-glyph
 * title and the poster's fact strip, now pointing at the gallery. A still
 * picture instead of the landing's video and scroll parallax, so it scrolls
 * fast. Every value comes from facts.ts.
 */
export function ElementalAfterHero() {
  const { date, venueTh } = ELEMENTAL.demoDay;
  return (
    <section
      className={`${trirong.variable} relative flex min-h-[100svh] flex-col justify-between overflow-hidden`}
      style={{ backgroundColor: EL_GROUND.bg }}
    >
      <Image
        src={KEY_VISUAL_MEDIA.scenePoster}
        alt="หุบเขาริมแม่น้ำ ภาพหลักของ Elemental Hackathon"
        fill
        priority
        sizes="100vw"
        className="object-cover object-[50%_40%] md:object-[60%_35%]"
      />

      <div className="relative z-10 mx-auto w-full max-w-7xl px-5 sm:px-10" style={{ paddingTop: "calc(var(--site-nav-h) + 8svh)" }}>
        <h1 style={{ fontFamily: EL_FONT.display, color: EL.ink, lineHeight: 0.92 }}>
          <span className="block" style={{ fontSize: "clamp(62px, min(13vw, 15svh), 9.5rem)", fontWeight: 200, letterSpacing: "-0.01em" }}>
            <GlyphTitle />
          </span>
          <span className="block italic tracking-tight" style={{ fontSize: "clamp(3.6rem, min(11.4vw, 13.2svh), 8.4rem)", fontWeight: 300 }}>
            Hackathon
          </span>
        </h1>
        <div className="mt-5 max-w-xl px-4 py-3 sm:mt-7 sm:px-5 sm:py-4" style={{ backgroundColor: SCRIM, color: EL.ink }}>
          <p className="text-[20px] sm:text-[22px]" style={{ fontFamily: EL_FONT.display, fontWeight: 300, lineHeight: 1.3 }}>
            {ELEMENTAL.taglineTh.join(" ")}
          </p>
          <p className="mt-2 text-[16px]" style={{ fontFamily: EL_FONT.body, lineHeight: 1.6 }}>
            ผลงานของทีมที่แก้ปัญหาสิ่งแวดล้อมตามธาตุ น้ำ ดิน ลม ไฟ และอีเธอร์
          </p>
        </div>
      </div>

      <div
        className="relative z-10 mt-10 w-full"
        style={{ backgroundColor: EL_GROUND.bar, borderTop: RULE, "--el-rule": EL_GROUND.rule } as CSSProperties}
      >
        <div className="mx-auto grid max-w-7xl grid-cols-2">
          <Fact tag="วันแข่ง" value={thaiDayRange()} sub={ELEMENTAL.formatShortTh} className="border-r border-[color:var(--el-rule)]" />
          <Fact tag="Demo Day" value={`${formatThaiDate(date)} ${Number(date.slice(0, 4)) + 543}`} sub={venueTh} />
        </div>
        <div
          className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-5 py-3 sm:px-8 sm:py-4"
          style={{ borderTop: RULE }}
        >
          <Link
            href={PARTICIPANT_HOME_PATH}
            data-cta="hero-participant"
            className="inline-flex min-h-12 items-center text-[15px] underline underline-offset-4"
            style={{ fontFamily: EL_FONT.body, color: EL_GROUND.secondary }}
          >
            {PARTICIPANT_SIGNIN_LABEL}
          </Link>
          <Link
            href={GALLERY}
            className="inline-flex min-h-12 shrink-0 items-center justify-center bg-[var(--el-cta)] px-6 text-[17px] font-semibold transition-colors duration-150 [@media(hover:hover)]:hover:bg-[var(--el-cta-pressed)] active:bg-[var(--el-cta-pressed)]"
            style={
              {
                fontFamily: EL_FONT.body,
                color: EL_GROUND.actionInk,
                "--el-cta": EL_GROUND.action,
                "--el-cta-pressed": EL_GROUND.actionPressed,
              } as CSSProperties
            }
          >
            ดูผลงาน <Arrow weight="bold" className="ml-1.5" />
          </Link>
        </div>
      </div>
    </section>
  );
}
