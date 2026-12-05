import { PassionSeedWordmark } from "@/components/hackathon/PassionSeedWordmark";
import { trirong } from "@/components/hackathon/elemental/fonts";
import { ElementalWordmark } from "@/components/hackathon/elemental/share/ui";
import { SPEAKER_QA } from "@/lib/hackathon/elemental/guidebook";
import { QA_COPY } from "@/lib/hackathon/elemental/mentor-door";

import { EL, EL_FONT, EL_GROUND } from "../brand";
import { ELEMENT_ICON_COLOR, ElementIcon, type ElementIconKey } from "../element-icons";

/**
 * Elemental Hackathon, one poster per owner Q&A session (Big, 2026-12-05),
 * for the IG and Discord feed (1080x1350) and Stories (1080x1920).
 *
 * Slide 2's look (info/ElementalInfoPoster.tsx): a photo under a dark veil,
 * film grain, cream Trirong. The photo is the session's own element scene,
 * the end frame of its element video (media/elements/<element>-after.webp),
 * not the shared fire key art (Big, 2026-12-05: "use that + bg of water").
 * The element icon stands in for a portrait, since main has none for these owners.
 *
 * Every poster carries (Big's rule, 2026-12-05; brain
 * private/hackathon-ops/sponsors-and-speakers.md, "On every new poster and
 * post"): the Elemental logotype, the passionseed logotype (never the seed
 * icon with typed text), and confirmed sponsors only, bigger for a higher tier.
 *
 * Never a Meet link: students get it on /hackathon/elemental/mentors when the
 * session opens. Copy is the guidebook's SPEAKER_QA and the mentors page's
 * QA_COPY. No em dashes.
 */

export const W = 1080;
export const FEED_H = 1350;
export const STORY_H = 1920;
const PAD = 64;
/** The element's scene: the end frame of its element video (720x900, 4:5). */
const scene = (el: ElementIconKey) => `/hackathon/elemental/media/elements/${el}-after.webp`;
/**
 * Less than slide 2's 0.8, so the scene shows, but enough that cream and the
 * subtitle grey hold at least 4.5:1 on the scene's brightest parts.
 */
const VEIL = 0.62;
const HIGHLIGHT = "#ffd067";
const MENTORS_URL = "passionseed.org/hackathon/elemental/mentors";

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
 * Confirmed sponsors, by tier, as in the brain's sponsor table (brain PR #195,
 * 2026-12-05). Height in px is the tier: ฿10,000, then ฿5,000, then ฿1,000.
 * RDCW's tier is "(fill in)" there (no recorded value), so it sits with the
 * smallest. Files: public/hackathon/elemental/sponsor/.
 */
const TIER_H = { t10k: 80, t5k: 54, t1k: 38 } as const;
/**
 * The *-trim files are the originals with their empty margins cut (sharp
 * trim), so the height is the visible mark's. RDCW's mark is a pale square
 * with white type: it skips the multiply blend and gets a little more height
 * so the type reads.
 */
const SPONSORS: { name: string; src: string; w: number; h: number; tier: keyof typeof TIER_H; height?: number; blend?: boolean }[] = [
  { name: "Yintian", src: "yintian-trim.png", w: 331, h: 191, tier: "t10k" },
  { name: "AirGradient", src: "airgradient-blue.svg", w: 509, h: 257, tier: "t10k" },
  { name: "GEPP Sa-Ard", src: "gepp-trim.png", w: 444, h: 239, tier: "t5k" },
  { name: "DHA Siamwalla", src: "dhas-trim.png", w: 159, h: 191, tier: "t5k" },
  { name: "De La Lita", src: "delalita-trim.png", w: 640, h: 360, tier: "t5k" },
  { name: "Cocori", src: "cocori-trim.png", w: 362, h: 330, tier: "t5k" },
  { name: "AI-Kid School", src: "ai-kid-school-trim.png", w: 200, h: 57, tier: "t1k", height: 36 },
  { name: "RDCW Slip Verify", src: "rdcw-slip-verify-trim.png", w: 256, h: 256, tier: "t1k", height: 46, blend: false },
];

/** The mentors page's line, with the page's address where it says "ที่นี่". */
const LINK_LINE = QA_COPY.linkLater.split("ที่นี่");

function SponsorBand({ story }: { story: boolean }) {
  return (
    <div className="relative flex items-center justify-between" style={{ background: EL.cream, padding: story ? `36px ${PAD}px 150px` : `28px ${PAD}px`, gap: 20 }}>
      {SPONSORS.map((s) => {
        const h = s.height ?? TIER_H[s.tier];
        return (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={s.name} src={`/hackathon/elemental/sponsor/${s.src}`} alt={s.name} height={h} width={Math.round((h * s.w) / s.h)} style={{ display: "block", mixBlendMode: s.blend === false ? undefined : "multiply" }} />
        );
      })}
    </div>
  );
}

export function ElementalQaPoster({ session, story = false, id }: { session: QaSession; story?: boolean; id: string }) {
  const H = story ? STORY_H : FEED_H;
  // Aether's violet is only about 3:1 on the veiled scene; its lilac is well over 4.5:1.
  const color = session.element === "aether" ? EL.aetherLilac : ELEMENT_ICON_COLOR[session.element];
  const long = session.name.length > 14;
  const nameSize = story ? (long ? 92 : 140) : long ? 78 : 100;
  return (
    <div id={id} className={`${trirong.variable} relative overflow-hidden`} style={{ width: W, height: H, backgroundColor: EL.char, color: EL.cream, display: "flex", flexDirection: "column" }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={scene(session.element)} alt="" className="absolute inset-0 h-full w-full object-cover" />
      <div className="absolute inset-0" style={{ backgroundColor: EL.char, opacity: VEIL }} />
      {/* A local backing for the header only: dark at the top, gone by the element row. */}
      <div className="absolute inset-x-0 top-0" style={{ height: story ? 640 : 420, background: `linear-gradient(to bottom, rgba(30,28,26,0.55) 0%, rgba(30,28,26,0.4) 55%, rgba(30,28,26,0) 100%)` }} />
      {/*
        The wordmark's Earth "m" is drawn in dark greys and the Air "a" has
        black cells, both for the key poster's pale sky; on this dark ground
        they vanish ("El..ent"). Lift them here only, by their data-glyph
        hooks, without touching the shared component.
      */}
      <style>{`#${id} [data-glyph="earth"] [data-glyph-pixels]{filter:brightness(2.8)}#${id} [data-glyph="air"] [data-glyph-pixels]{filter:brightness(1.7)}`}</style>
      <svg className="pointer-events-none absolute inset-0" width={W} height={H} aria-hidden="true">
        <filter id={`${id}-grain`}>
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="7" />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <rect width={W} height={H} filter={`url(#${id}-grain)`} opacity="0.12" style={{ mixBlendMode: "overlay" }} />
      </svg>

      <div className="relative flex flex-1 flex-col" style={{ padding: `${story ? 230 : PAD}px ${PAD}px ${story ? 64 : 56}px` }}>
        <div className="flex items-center" style={{ color: EL.cream }}>
          <span className="flex items-baseline whitespace-nowrap" style={{ gap: 14, fontFamily: EL_FONT.display }}>
            <ElementalWordmark size={story ? 76 : 72} />
            <span style={{ fontWeight: 300, fontStyle: "italic", fontSize: story ? 76 : 72, lineHeight: 1 }}>Hackathon</span>
          </span>
        </div>
        {/* The passionseed logotype at 1.7x its first size (Big, 2026-12-05) shares the title's line, so the first line keeps its width. */}
        <div className="flex items-center justify-between" style={{ marginTop: 28, gap: 24 }}>
          <p className="m-0 whitespace-nowrap" style={{ fontFamily: EL_FONT.display, fontWeight: 300, fontSize: story ? 64 : 56, lineHeight: 1.3 }}>
            {SPEAKER_QA.title}
          </p>
          <PassionSeedWordmark height={51} style={{ color: EL.cream }} />
        </div>
        {story ? <div className="flex-1" /> : null}

        <div style={{ marginTop: story ? 72 : 44, borderTop: "1px solid rgba(243,239,230,0.28)", paddingTop: story ? 56 : 40 }}>
          <div className="flex items-center" style={{ gap: 22 }}>
            <ElementIcon element={session.element} size={story ? 120 : 76} id={`${id}-icon`} />
            <span style={{ fontFamily: EL_FONT.display, fontWeight: 400, fontSize: story ? 52 : 38, lineHeight: 1.3, color }}>{session.elementTh}</span>
          </div>
          <h1 className="m-0" style={{ marginTop: story ? 36 : 24, fontFamily: EL_FONT.display, fontWeight: 300, fontSize: nameSize, lineHeight: 1.25, letterSpacing: "-0.01em" }}>
            {session.name}
          </h1>
          <p className="m-0" style={{ marginTop: 10, fontFamily: EL_FONT.display, fontWeight: 300, fontSize: story ? 38 : 34, lineHeight: 1.4, color: EL_GROUND.secondary }}>
            {session.sub}
          </p>
        </div>

        <div className="flex items-baseline whitespace-nowrap" style={{ marginTop: story ? 96 : 52, gap: 28, fontFamily: EL_FONT.display }}>
          <span style={{ fontWeight: 300, fontSize: story ? 84 : 60, lineHeight: 1.3 }}>{session.day}</span>
          <span style={{ fontWeight: 400, fontSize: story ? 84 : 60, lineHeight: 1.3, color: HIGHLIGHT }}>{session.time} น.</span>
        </div>

        <div className="flex-1" />

        <p className="m-0" style={{ fontFamily: EL_FONT.display, fontWeight: 400, fontSize: story ? 38 : 34, lineHeight: 1.4 }}>
          {SPEAKER_QA.lead}
        </p>
        <p className="m-0" style={{ marginTop: 10, fontFamily: EL_FONT.display, fontWeight: 300, fontSize: story ? 30 : 27, lineHeight: 1.5, color: EL_GROUND.secondary }}>
          {LINK_LINE[0]}ที่{" "}
          <span style={{ fontFamily: EL_FONT.mono, fontSize: story ? 26 : 23, color: HIGHLIGHT }}>{MENTORS_URL}</span>
          <br />
          {LINK_LINE[1]?.trim()}
        </p>
      </div>

      <SponsorBand story={story} />
    </div>
  );
}
