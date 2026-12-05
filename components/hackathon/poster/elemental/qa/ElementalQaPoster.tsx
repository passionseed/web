import type { CSSProperties, ReactNode } from "react";
import { Trirong } from "next/font/google";

import { PassionSeedWordmark } from "@/components/hackathon/PassionSeedWordmark";
import { ElementalWordmark } from "@/components/hackathon/elemental/share/ui";
import { SPEAKER_QA } from "@/lib/hackathon/elemental/guidebook";
import { QA_COPY } from "@/lib/hackathon/elemental/mentor-door";

import { EL, EL_FONT, EL_GROUND } from "../brand";
import { ElementIcon, type ElementIconKey } from "../element-icons";

/**
 * Elemental Hackathon, one poster per owner Q&A session (Big, 2026-12-05),
 * for the IG and Discord feed (1080x1350) and Stories (1080x1920).
 *
 * The time is the hero, and the poster is the game world, not a letterhead
 * (Big, 2026-12-05: the cream version was "too white"). Two variants:
 * - A: the key visual's sky on top, fading into the landing page's dark
 *   ground (as FooterWordmark does). The element colour is the only colour
 *   on the ground.
 * - B: the whole sheet in the element's colour, all type in ink.
 *
 * Every poster carries (Big's rule, 2026-12-05; brain
 * private/hackathon-ops/sponsors-and-speakers.md, "On every new poster and
 * post"): the Elemental logotype, the passionseed logotype (never the seed
 * icon with typed text), and confirmed sponsors only, bigger for a higher tier.
 *
 * Never a Meet link: students get it on /hackathon/elemental/mentors when the
 * session opens. Copy is the guidebook's SPEAKER_QA and the mentors page's
 * QA_COPY. No em dashes. Trirong at 400 or 500 for type; the wordmark keeps
 * its own 200.
 */

const trirong = Trirong({
  weight: ["200", "400", "500"],
  style: ["normal", "italic"],
  subsets: ["thai", "latin"],
  variable: "--font-trirong",
});

export const W = 1080;
export const FEED_H = 1350;
export const STORY_H = 1920;
const X = 64;
/**
 * The key visual's pale sky. plate-key-blue gave ink only about 6.4:1 on
 * average behind the header (sampled 2026-12-05); this one gives about 12.9:1.
 */
const PLATE = "/hackathon/poster/elemental/plate-key.png";
const MENTORS_URL = "passionseed.org/hackathon/elemental/mentors";

export type QaVariant = "A" | "B";

export type QaSession = {
  org: string;
  element: ElementIconKey;
  elementTh: string;
  name: string;
  sub: string;
  day: string;
  time: string;
};

/** The five sessions, all confirmed and live (Bangkok time). */
export const QA_SESSIONS: QaSession[] = [
  { org: "enlaw", element: "water", elementTh: "ธาตุน้ำ", name: "EnLAW", sub: "มูลนิธินิติธรรมสิ่งแวดล้อม · ทอล์ก พร้อม Q&A", day: "อา. 6 ธ.ค.", time: "10:30–11:00" },
  { org: "breath-council-cm", element: "air", elementTh: "ธาตุลม", name: "ปริศนา พรหมมา", sub: "สภาลมหายใจเชียงใหม่", day: "อา. 6 ธ.ค.", time: "16:30–17:30" },
  { org: "airgradient", element: "air", elementTh: "ธาตุลม", name: "ทีม AirGradient", sub: "เครื่องวัดคุณภาพอากาศ", day: "จ. 7 ธ.ค.", time: "14:00–15:00" },
  { org: "panthipa", element: "aether", elementTh: "ธาตุอีเธอร์", name: "พี่พา", sub: "พันธุ์ทิพา สุขสิริสรณ์ · Psyche Integration", day: "อ. 8 ธ.ค.", time: "19:00–20:00" },
  { org: "waraporn-cmu", element: "air", elementTh: "ธาตุลม", name: "รศ.ดร.วราภรณ์ บุญเชียง", sub: "คณะสาธารณสุขศาสตร์ มช.", day: "พ. 9 ธ.ค.", time: "17:00–18:00" },
];

/**
 * A: the element's colour on the dark ground, all at least 7:1 on #0c0d0c.
 * Aether uses lilac, as violet is only about 6:1.
 */
const ON_GROUND: Partial<Record<ElementIconKey, string>> = { water: EL.toxicCyan, air: EL.toxicYellow, aether: EL.aetherLilac, earth: EL.toxicRust, fire: EL.flame };
/** B: the sheet's fill, from brand.ts. Ink on each is at least 8:1. */
const FILL: Partial<Record<ElementIconKey, string>> = { water: EL.toxicCyan, air: EL.toxicYellow, aether: EL.aetherLilac, earth: EL.toxicRust, fire: EL.flame };

/**
 * Confirmed sponsors, by tier, as in the brain's sponsor table (brain PR #195,
 * 2026-12-05): ฿10,000, then ฿5,000, then ฿1,000. RDCW's tier is "(fill in)"
 * there (no recorded value), so it sits with the smallest. The *-trim files
 * are the originals with their empty margins cut (sharp trim), so the height
 * set here is the visible mark's.
 */
const TIER_H = { t10k: 84, t5k: 56, t1k: 40 } as const;
const SPONSORS: { name: string; src: string; w: number; h: number; tier: keyof typeof TIER_H }[] = [
  { name: "Yintian", src: "yintian-trim.png", w: 331, h: 191, tier: "t10k" },
  { name: "AirGradient", src: "airgradient-blue.svg", w: 509, h: 257, tier: "t10k" },
  { name: "GEPP Sa-Ard", src: "gepp-trim.png", w: 444, h: 239, tier: "t5k" },
  { name: "DHA Siamwalla", src: "dhas-trim.png", w: 159, h: 191, tier: "t5k" },
  { name: "De La Lita", src: "delalita-trim.png", w: 640, h: 360, tier: "t5k" },
  { name: "Cocori", src: "cocori-trim.png", w: 362, h: 330, tier: "t5k" },
  { name: "AI-Kid School", src: "ai-kid-school-trim.png", w: 200, h: 57, tier: "t1k" },
  { name: "RDCW Slip Verify", src: "rdcw-slip-verify-trim.png", w: 256, h: 256, tier: "t1k" },
];

/** The mentors page's line, with the page's address where it says "ที่นี่". */
const LINK_LINE = QA_COPY.linkLater.split("ที่นี่");

function SponsorStrip({ top, background }: { top: number; background: string }) {
  return (
    <div className="absolute inset-x-0 flex items-center justify-between" style={{ top, height: 180, padding: "0 48px", background, gap: 24 }}>
      {SPONSORS.map((s) => {
        const h = TIER_H[s.tier];
        return (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={s.name} src={`/hackathon/elemental/sponsor/${s.src}`} alt={s.name} height={h} width={Math.round((h * s.w) / s.h)} style={{ display: "block", mixBlendMode: "multiply" }} />
        );
      })}
    </div>
  );
}

function At({ top, children, style }: { top: number; children: ReactNode; style?: CSSProperties }) {
  return (
    <div className="absolute" style={{ left: X, right: X, top, ...style }}>
      {children}
    </div>
  );
}

const type = (weight: 400 | 500, size: number, lineHeight: number, extra?: CSSProperties): CSSProperties => ({
  margin: 0,
  fontFamily: EL_FONT.display,
  fontWeight: weight,
  fontSize: size,
  lineHeight: `${lineHeight}px`,
  whiteSpace: "nowrap",
  ...extra,
});

/** y positions of every zone, from the spec (Big, 2026-12-05). */
const ZONES = {
  feed: { header: 56, element: 476, name: 614, sub: 740, day: 810, time: 888, access: 1030, link: 1090, sponsors: 1170, skyEnd: 300, fadeEnd: 470 },
  story: { header: 250, element: 640, name: 784, sub: 932, day: 1030, time: 1118, access: 1300, link: 1372, sponsors: 1540, skyEnd: 480, fadeEnd: 620 },
} as const;

export function ElementalQaPoster({ session, story = false, variant = "A", id }: { session: QaSession; story?: boolean; variant?: QaVariant; id: string }) {
  const H = story ? STORY_H : FEED_H;
  const z = story ? ZONES.story : ZONES.feed;
  const b = variant === "B";
  const fill = FILL[session.element] ?? EL.toxicCyan;
  const ground = b ? fill : EL_GROUND.bg;
  const text = b ? EL.ink : EL.cream;
  const soft = b ? EL.ink : EL_GROUND.secondary;
  const accent = b ? EL.ink : ON_GROUND[session.element] ?? EL.cream;
  const long = session.name.length > 14;
  const nameSize = story ? (long ? 88 : 120) : long ? 76 : 104;
  const timeSize = story ? 140 : 128;
  const daySize = story ? 80 : 72;
  return (
    <div id={id} className={`${trirong.variable} relative overflow-hidden`} style={{ width: W, height: H, backgroundColor: ground, color: text }}>
      {b ? null : (
        <>
          {/* The sky at full strength, then a straight fade into the ground. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={PLATE} alt="" className="absolute left-0 top-0 max-w-none" width={W} height={FEED_H} style={{ width: W, height: FEED_H }} />
          <div className="absolute inset-x-0" style={{ top: z.skyEnd, height: z.fadeEnd - z.skyEnd, background: `linear-gradient(to bottom, rgba(12,13,12,0) 0%, ${EL_GROUND.bg} 100%)` }} />
          <div className="absolute inset-x-0 bottom-0" style={{ top: z.fadeEnd, background: EL_GROUND.bg }} />
        </>
      )}
      <svg className="pointer-events-none absolute inset-0" width={W} height={H} aria-hidden="true">
        <filter id={`${id}-grain`}>
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="7" />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <rect width={W} height={H} filter={`url(#${id}-grain)`} opacity="0.1" style={{ mixBlendMode: "overlay" }} />
      </svg>

      <At top={z.header} style={{ color: EL.ink }}>
        <span className="flex items-baseline whitespace-nowrap" style={{ gap: 14, fontFamily: EL_FONT.display }}>
          <ElementalWordmark size={68} />
          <span style={{ fontWeight: 400, fontStyle: "italic", fontSize: 68, lineHeight: 1 }}>Hackathon</span>
        </span>
        <div style={{ marginTop: 22 }}>
          <PassionSeedWordmark height={story ? 50 : 44} style={{ color: EL.ink }} />
        </div>
      </At>

      <At top={z.element}>
        <div className="flex items-center" style={{ gap: 28 }}>
          <ElementIcon element={session.element} size={120} color={b ? EL.ink : accent} />
          <p style={type(500, 56, 72, { color: accent })}>{session.elementTh}</p>
        </div>
      </At>

      <At top={z.name}>
        <h1 style={type(500, nameSize, Math.round(nameSize * 1.2), { letterSpacing: "-0.01em" })}>{session.name}</h1>
      </At>
      <At top={z.sub}>
        <p style={type(400, story ? 38 : 34, story ? 52 : 46, { color: soft })}>{session.sub}</p>
      </At>

      <At top={z.day}>
        <p style={type(400, daySize, daySize + 8)}>{session.day}</p>
      </At>
      <At top={z.time}>
        <p style={type(500, timeSize, timeSize + 4, { color: b ? EL.ink : EL_GROUND.number, letterSpacing: "-0.02em" })}>{session.time} น.</p>
      </At>

      <At top={z.access}>
        <p style={type(500, 48, 60)}>{SPEAKER_QA.lead}</p>
      </At>
      <At top={z.link}>
        <p style={type(400, story ? 30 : 28, story ? 42 : 40, { color: soft, whiteSpace: "normal" })}>
          {LINK_LINE[0]}ที่ <span style={{ fontFamily: EL_FONT.mono, fontSize: story ? 28 : 26 }}>{MENTORS_URL}</span>
          <br />
          {LINK_LINE[1]?.trim()}
        </p>
      </At>

      <SponsorStrip top={z.sponsors} background={b ? `color-mix(in srgb, ${fill} 22%, ${EL.cream})` : EL.cream} />
    </div>
  );
}
