import { trirong } from "@/components/hackathon/elemental/fonts";
import { ElementalWordmark } from "@/components/hackathon/elemental/share/ui";
import { OWNER_PROBLEMS } from "@/components/hackathon/elemental/problem-owners";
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
  /** The picture beside the name: the owner's photo, the product, or (no photo) the org logo on a light chip. */
  slot: { kind: "photo"; src: string } | { kind: "logo"; src: string; w: number; h: number };
  /** A small logo by the name, when the slot holds something else. */
  logo?: { src: string; w: number; h: number; alt: string };
  /**
   * A problem owner's session (Big, 2026-12-06: "put the speaker image as main
   * background and make the logo bigger"): her photo fills the poster, the
   * org logo (the slot) sits big on a cream card, and a detail slide carries
   * her problem as the site shows it (OWNER_PROBLEMS[problemId]).
   */
  /** A talk on the owner's problem before the Q&A (Big, 2026-12-07: "Mekong problem owner talks"). */
  talk?: boolean;
  /** The small picture on the day lineup, when the slot isn't a photo. */
  thumb?: string;
  owner?: { problemId: string; role: string; bg: string; bgDetail: string; feedFocusY: string; /** A 1080x1920 crop for the Story; without it the Story uses bg. */ bgStory?: string };
};

/**
 * Images, copied and resized from what we already have (2026-12-06):
 * - panthipa.jpg, waraporn.jpg: photos the owners sent for the event (brain
 *   private/hackathon-ops/media/speakers/).
 * - enlaw-logo.png, airgradient-logo-white.svg: brain media/sponsor-logos/.
 * - cm-breath-council-logo.png: the logo on the council's own website,
 *   cmbreathcouncil.org (no file in the brain).
 * - airgradient-open-air.jpg: a crop of public/hackathon/elemental/airgradient/open-air-wall.jpg.
 * - mekong-bg.jpg, mekong-bg-2.jpg: stills (1080x1920) from the two clips
 *   มาลี sent for her Q&A poster (Drive, 2026-12-06).
 * - mekong-school-logo.png: brain media/sponsor-logos/.
 * No EnLAW speaker or ปริศนา photo exists, so their slot holds the org logo.
 * No CMU logo is in the repo, so รศ.ดร.วราภรณ์ has her photo only.
 */
const QA_IMG = "/hackathon/poster/elemental/qa";

/** The six sessions, all confirmed and live (Bangkok time), in time order. */
export const QA_SESSIONS: QaSession[] = [
  { org: "enlaw", element: "water", elementTh: "ธาตุน้ำ", name: "EnLAW", sub: "มูลนิธินิติธรรมสิ่งแวดล้อม · ทอล์ก พร้อม Q&A", day: "อา. 6 ธ.ค.", time: "10:30–11:00", slot: { kind: "logo", src: `${QA_IMG}/enlaw-logo.png`, w: 720, h: 171 } },
  { org: "breath-council-cm", element: "air", elementTh: "ธาตุลม", name: "ปริศนา พรหมมา", sub: "สภาลมหายใจเชียงใหม่", day: "อา. 6 ธ.ค.", time: "16:30–17:30", slot: { kind: "logo", src: `${QA_IMG}/cm-breath-council-logo.png`, w: 600, h: 600 } },
  {
    org: "mekong-school", element: "water", elementTh: "ธาตุน้ำ", name: "มาลี พัฒนประสิทธิ์พร", sub: "โฮงเฮียนแม่น้ำของ · The Mekong School", day: "จ. 7 ธ.ค.", time: "10:00–11:00", talk: true,
    slot: { kind: "logo", src: `${QA_IMG}/mekong-school-logo.png`, w: 388, h: 520 },
    owner: { problemId: "mekong", role: "กระบวนกรและผู้ประสานงาน Mekong Youth Program", bg: `${QA_IMG}/mekong-bg.jpg`, bgDetail: `${QA_IMG}/mekong-bg-2.jpg`, feedFocusY: "56%" },
  },
  { org: "airgradient", element: "air", elementTh: "ธาตุลม", name: "ทีม AirGradient", sub: "เครื่องวัดคุณภาพอากาศ", day: "จ. 7 ธ.ค.", time: "14:00–15:00", slot: { kind: "photo", src: `${QA_IMG}/airgradient-open-air.jpg` }, logo: { src: `${QA_IMG}/airgradient-logo-white.svg`, w: 509, h: 257, alt: "AirGradient" } },
  /**
   * Moved to Mon 7 Dec 20:30 as a talk on her problem plus Q&A (Big,
   * 2026-12-07: "20:30. About the problem she put on web. And she talks
   * today"). No end time given, so the poster shows the start only. Photo and
   * logo from her owner-kit upload, 2026-12-06 (portrait-Panthipa.jpg,
   * logo-Psyche_Integration.jpg), cropped for feed and Story with the wall
   * colour extended above her.
   */
  {
    org: "panthipa", element: "aether", elementTh: "ธาตุอีเธอร์", name: "พันธุ์ทิพา สุขสิริสรณ์", sub: "Psyche Integration", day: "จ. 7 ธ.ค.", time: "20:30", talk: true, thumb: `${QA_IMG}/panthipa-square.jpg`,
    slot: { kind: "logo", src: `${QA_IMG}/psyche-integration-logo.png`, w: 600, h: 655 },
    owner: { problemId: "panthipa", role: "พี่พา · นักวิจัยพฤติกรรมมนุษย์เชิงระบบ", bg: `${QA_IMG}/panthipa-bg.jpg`, bgDetail: `${QA_IMG}/panthipa-bg.jpg`, feedFocusY: "50%", bgStory: `${QA_IMG}/panthipa-bg-story.jpg` },
  },
  {
    org: "waraporn-cmu", element: "air", elementTh: "ธาตุลม", name: "รศ.ดร.วราภรณ์ บุญเชียง", sub: "มหาวิทยาลัยเชียงใหม่", day: "พ. 9 ธ.ค.", time: "17:00–18:00",
    // No CMU logo is in the repo, so her photo stays the slot and the owner poster shows no logo card.
    slot: { kind: "photo", src: `${QA_IMG}/waraporn.jpg` },
    owner: { problemId: "waraporn", role: "คณบดีคณะสาธารณสุขศาสตร์", bg: `${QA_IMG}/waraporn-bg.jpg`, bgDetail: `${QA_IMG}/waraporn-bg.jpg`, feedFocusY: "50%", bgStory: `${QA_IMG}/waraporn-bg-story.jpg` },
  },
];

/**
 * Confirmed sponsors, by tier, as in the brain's sponsor table (brain PR #195,
 * 2026-12-05). Height in px is the tier: ฿10,000, then ฿5,000, then ฿1,000.
 * RDCW's tier is "(fill in)" there (no recorded value), so it sits with the
 * smallest. Files: public/hackathon/elemental/sponsor/.
 */
// Ten logos since Ichitan and Lactasoy joined (Big, 2026-12-09), so every tier is a little smaller to fit one row.
const TIER_H = { t10k: 70, t5k: 48, t1k: 34 } as const;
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
  // ฿5,500 in products (brain sponsors-and-speakers.md, Big 2026-12-08). The group logo, trimmed.
  { name: "Ichitan", src: "ichitan-trim.png", w: 875, h: 887, tier: "t5k" },
  // Added by Big 2026-12-09; value not in the brain, so the smallest tier. Their 2019 logo (Wikimedia Commons), a blue box, so no multiply blend.
  { name: "Lactasoy", src: "lactasoy.png", w: 600, h: 312, tier: "t1k", blend: false },
  { name: "AI-Kid School", src: "ai-kid-school-trim.png", w: 200, h: 57, tier: "t1k", height: 32 },
  { name: "RDCW Slip Verify", src: "rdcw-slip-verify-trim.png", w: 256, h: 256, tier: "t1k", height: 46, blend: false },
];

/**
 * The wordmark's pixel letters were drawn for the key poster's pale sky; on a
 * dark ground they fade (Big, 2026-12-06: "the elemental hackathon logo isn't
 * readable well"). Here only, by its data hooks: the letters go one weight up
 * from hairline, Water and Fire get brighter, Earth's dark greys lift, and
 * Air's smoke (greys and black) is inverted to pale smoke.
 */
const wordmarkFix = (id: string) =>
  `#${id} [data-wm]>span{font-weight:300!important}` +
  `#${id} [data-glyph="water"] [data-glyph-pixels]{filter:brightness(1.5) saturate(1.3)}` +
  `#${id} [data-glyph="earth"] [data-glyph-pixels]{filter:brightness(2.8)}` +
  `#${id} [data-glyph="air"] [data-glyph-pixels]{filter:invert(1) brightness(1.05)}` +
  `#${id} [data-glyph="fire"] [data-glyph-pixels]{filter:brightness(1.2)}`;

/**
 * Who runs it, as in the site's top bar (ElementalTopBar): The Next Decade ×
 * passionseed (Big, 2026-12-06: "put passionseed x tndh logo there instead of
 * logotype"), then the seed logo for passionseed (Big, 2026-12-06:
 * "passionseed seed logo"; brain brand/passionseed-logo-512.png), in place of
 * the logotype. The Next Decade logo is HackLogo.png trimmed, in cream as the
 * top bar shows it on dark.
 */
function Lockup({ scale = 1 }: { scale?: number }) {
  const h = Math.round(64 * scale);
  return (
    <div className="flex items-center" style={{ flex: "none", gap: Math.round(16 * scale) }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`${QA_IMG}/the-next-decade.png`} alt="The Next Decade" height={h} width={Math.round((h * 467) / 240)} style={{ display: "block", filter: "brightness(0) invert(1)", opacity: 0.92 }} />
      <span aria-hidden="true" style={{ fontFamily: EL_FONT.mono, fontSize: Math.round(26 * scale), opacity: 0.7 }}>
        ×
      </span>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`${QA_IMG}/passionseed-seed.png`} alt="Passion Seed" height={Math.round(72 * scale)} width={Math.round(72 * scale)} style={{ display: "block" }} />
    </div>
  );
}

/** The mentors page's line, with the page's address where it says "ที่นี่". */
const LINK_LINE = QA_COPY.linkLater.split("ที่นี่");

function SponsorBand({ story }: { story: boolean }) {
  return (
    <div className="relative flex items-center justify-between" style={{ background: EL.cream, padding: story ? `36px ${PAD}px 150px` : `28px ${PAD}px`, gap: 14 }}>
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

/** The picture slot: a rounded square with a thin element-colour edge, or a light chip for a logo. */
function Slot({ session, size, color }: { session: QaSession; size: number; color: string }) {
  const slot = session.slot;
  if (slot.kind === "photo") {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={slot.src} alt={session.name} width={size} height={size} style={{ display: "block", flex: "none", width: size, height: size, objectFit: "cover", borderRadius: 28, border: `3px solid ${color}` }} />
    );
  }
  const wide = slot.w / slot.h > 2;
  const w = wide ? Math.round(size * 1.75) : size;
  const h = wide ? Math.round(size * 0.62) : size;
  return (
    <div className="flex items-center justify-center" style={{ flex: "none", width: w, height: h, background: EL.cream, borderRadius: wide ? 24 : "50%", border: `3px solid ${color}`, padding: wide ? "0 28px" : 0, boxSizing: "border-box" }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={slot.src} alt="" width={wide ? w - 62 : size - 6} height={wide ? Math.round(((w - 62) * slot.h) / slot.w) : size - 6} style={{ display: "block", borderRadius: wide ? 0 : "50%" }} />
    </div>
  );
}

export function ElementalQaPoster({ session, story = false, id }: { session: QaSession; story?: boolean; id: string }) {
  if (session.owner) return <OwnerQaPoster session={session} story={story} id={id} />;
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
      <style>{wordmarkFix(id)}</style>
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
            <span data-wm><ElementalWordmark size={story ? 76 : 72} /></span>
            <span style={{ fontWeight: 400, fontStyle: "italic", fontSize: story ? 76 : 72, lineHeight: 1 }}>Hackathon</span>
          </span>
        </div>
        {/* The passionseed logotype at 1.7x its first size (Big, 2026-12-05) shares the title's line, so the first line keeps its width. */}
        <div className="flex items-center justify-between" style={{ marginTop: 28, gap: 24 }}>
          <p className="m-0 whitespace-nowrap" style={{ fontFamily: EL_FONT.display, fontWeight: 300, fontSize: story ? 64 : 56, lineHeight: 1.3 }}>
            {SPEAKER_QA.title}
          </p>
          <Lockup />
        </div>
        {story ? <div className="flex-1" /> : null}

        <div style={{ marginTop: story ? 72 : 44, borderTop: "1px solid rgba(243,239,230,0.28)", paddingTop: story ? 56 : 40 }}>
          <div className="flex items-center justify-between" style={{ gap: 32 }}>
            <div className="flex flex-col" style={{ gap: story ? 28 : 20, minWidth: 0 }}>
            <div className="flex items-center" style={{ gap: 22 }}>
              <ElementIcon element={session.element} size={story ? 120 : 76} id={`${id}-icon`} />
              <span style={{ fontFamily: EL_FONT.display, fontWeight: 400, fontSize: story ? 52 : 38, lineHeight: 1.3, color }}>{session.elementTh}</span>
            </div>
              {session.logo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={session.logo.src} alt={session.logo.alt} height={story ? 72 : 60} width={Math.round(((story ? 72 : 60) * session.logo.w) / session.logo.h)} style={{ display: "block" }} />
              ) : null}
            </div>
            <Slot session={session} size={story ? 320 : 240} color={color} />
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

const SHADE = "30,28,26";

/**
 * Thai with line breaks only at its spaces: Chrome's dictionary splits words
 * it doesn't know ("เมีย/นมา"), so each space-separated run stays whole.
 */
function ThaiRuns({ text }: { text: string }) {
  return (
    <>
      {text.split(" ").flatMap((run, i) => [
        i ? " " : null,
        <span key={i} style={{ whiteSpace: "nowrap" }}>
          {run}
        </span>,
      ])}
    </>
  );
}
const OWNER_TITLE = "Q&A กับเจ้าของโจทย์";
const OWNER_TALK_TITLE = "ทอล์ก + Q&A กับเจ้าของโจทย์";

/** Film grain and the wordmark fix, shared by the owner sheets. */
function Texture({ id, h }: { id: string; h: number }) {
  return (
    <>
      <style>{wordmarkFix(id)}</style>
      <svg className="pointer-events-none absolute inset-0" width={W} height={h} aria-hidden="true">
        <filter id={`${id}-grain`}>
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="7" />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <rect width={W} height={h} filter={`url(#${id}-grain)`} opacity="0.12" style={{ mixBlendMode: "overlay" }} />
      </svg>
    </>
  );
}

function Header({ story, title }: { story: boolean; title: string }) {
  // The talk title is longer: one size down so the lockup keeps its margin.
  const long = title.length > 20;
  return (
    <>
      <span className="flex items-baseline whitespace-nowrap" style={{ gap: 14, fontFamily: EL_FONT.display }}>
        <span data-wm><ElementalWordmark size={story ? 76 : 72} /></span>
        <span style={{ fontWeight: 400, fontStyle: "italic", fontSize: story ? 76 : 72, lineHeight: 1 }}>Hackathon</span>
      </span>
      <div className="flex items-center justify-between" style={{ marginTop: 28, gap: 24 }}>
        <p className="m-0 whitespace-nowrap" style={{ fontFamily: EL_FONT.display, fontWeight: 300, fontSize: long ? (story ? 54 : 52) : story ? 64 : 56, lineHeight: 1.3 }}>
          {title}
        </p>
        <Lockup scale={long ? 0.88 : 1} />
      </div>
    </>
  );
}

/** The org logo, big, on a cream card: its brush ink is black and vanishes on the dark photo. */
function LogoCard({ session, height }: { session: QaSession; height: number }) {
  const slot = session.slot;
  if (slot.kind !== "logo") return null;
  return (
    <div style={{ flex: "none", background: EL.cream, borderRadius: 24, padding: 18, boxShadow: "0 10px 30px rgba(0,0,0,0.35)" }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={slot.src} alt={session.sub} height={height} width={Math.round((height * slot.w) / slot.h)} style={{ display: "block" }} />
    </div>
  );
}

/**
 * A problem owner's Q&A poster: her photo full-bleed, shaded only where type
 * sits (the header at the top, the details at the bottom), so her face and
 * the river stay clear between them.
 */
function OwnerQaPoster({ session, story, id }: { session: QaSession; story: boolean; id: string }) {
  const owner = session.owner!;
  const H = story ? STORY_H : FEED_H;
  const color = session.element === "aether" ? EL.aetherLilac : ELEMENT_ICON_COLOR[session.element];
  const shade = story
    ? `linear-gradient(to bottom, rgba(${SHADE},0.9) 0%, rgba(${SHADE},0.82) 16%, rgba(${SHADE},0.45) 23%, rgba(${SHADE},0) 30%, rgba(${SHADE},0) 43%, rgba(${SHADE},0.78) 49%, rgba(${SHADE},0.93) 57%, rgba(${SHADE},0.96) 100%)`
    : `linear-gradient(to bottom, rgba(${SHADE},0.92) 0%, rgba(${SHADE},0.8) 12%, rgba(${SHADE},0.4) 20%, rgba(${SHADE},0) 27%, rgba(${SHADE},0) 40%, rgba(${SHADE},0.8) 52%, rgba(${SHADE},0.94) 64%, rgba(${SHADE},0.96) 100%)`;
  return (
    <div id={id} className={`${trirong.variable} relative overflow-hidden`} style={{ width: W, height: H, backgroundColor: EL.char, color: EL.cream, display: "flex", flexDirection: "column" }}>
      {story ? (
        // 5% larger and lifted 110px, so her face clears the details block.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={owner.bgStory ?? owner.bg} alt="" className="absolute" style={{ width: 1134, height: 2016, left: -27, top: -110, maxWidth: "none" }} />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={owner.bg} alt="" className="absolute inset-0 h-full w-full object-cover" style={{ objectPosition: `50% ${owner.feedFocusY}` }} />
      )}
      <div className="absolute inset-0" style={{ background: shade }} />
      <Texture id={id} h={H} />

      <div className="relative flex flex-1 flex-col" style={{ padding: `${story ? 230 : PAD}px ${PAD}px ${story ? 64 : 52}px` }}>
        <Header story={story} title={session.talk ? OWNER_TALK_TITLE : OWNER_TITLE} />
        <div className="flex-1" />

        <div className="flex items-end justify-between" style={{ gap: 32 }}>
          <div className="flex flex-col" style={{ minWidth: 0 }}>
            <div className="flex items-center" style={{ gap: 18 }}>
              <ElementIcon element={session.element} size={story ? 84 : 60} id={`${id}-icon`} />
              <span style={{ fontFamily: EL_FONT.display, fontWeight: 400, fontSize: story ? 46 : 36, lineHeight: 1.3, color }}>เจ้าของโจทย์ {session.elementTh}</span>
            </div>
            <h1 className="m-0" style={{ marginTop: story ? 24 : 16, fontFamily: EL_FONT.display, fontWeight: 300, fontSize: story ? 80 : 74, lineHeight: 1.25, letterSpacing: "-0.01em", whiteSpace: "nowrap" }}>
              {session.name}
            </h1>
            <p className="m-0" style={{ marginTop: 8, fontFamily: EL_FONT.display, fontWeight: 300, fontSize: story ? 31 : 29, lineHeight: 1.45, color: EL_GROUND.secondary }}>
              <ThaiRuns text={owner.role} />
              <br />
              <ThaiRuns text={session.sub} />
            </p>
          </div>
          <LogoCard session={session} height={story ? 220 : 200} />
        </div>

        <div className="flex items-baseline whitespace-nowrap" style={{ marginTop: story ? 56 : 34, gap: 28, fontFamily: EL_FONT.display }}>
          <span style={{ fontWeight: 300, fontSize: story ? 84 : 60, lineHeight: 1.3 }}>{session.day}</span>
          <span style={{ fontWeight: 400, fontSize: story ? 84 : 60, lineHeight: 1.3, color: HIGHLIGHT }}>{session.time} น.</span>
        </div>

        <p className="m-0" style={{ marginTop: story ? 40 : 24, fontFamily: EL_FONT.display, fontWeight: 400, fontSize: story ? 38 : 32, lineHeight: 1.4 }}>
          {SPEAKER_QA.lead}
        </p>
        <p className="m-0" style={{ marginTop: 8, fontFamily: EL_FONT.display, fontWeight: 300, fontSize: story ? 30 : 26, lineHeight: 1.5, color: EL_GROUND.secondary }}>
          {LINK_LINE[0]}ที่{" "}
          <span style={{ fontFamily: EL_FONT.mono, fontSize: story ? 26 : 22, color: HIGHLIGHT }}>{MENTORS_URL}</span>
          <br />
          {LINK_LINE[1]?.trim()}
        </p>
      </div>

      <SponsorBand story={story} />
    </div>
  );
}

/**
 * Slide 2 of an owner's carousel (feed size): her problem in her own words,
 * exactly as the problems page shows it (title, body, and "what she wants
 * teams to think about"), over a second still from her clip.
 */
export function ElementalQaOwnerDetail({ session, id }: { session: QaSession; id: string }) {
  const owner = session.owner;
  const problem = owner ? OWNER_PROBLEMS.find((p) => p.id === owner.problemId) : undefined;
  if (!owner || !problem) return null;
  const color = session.element === "aether" ? EL.aetherLilac : ELEMENT_ICON_COLOR[session.element];
  return (
    <div id={id} className={`${trirong.variable} relative overflow-hidden`} style={{ width: W, height: FEED_H, backgroundColor: EL.char, color: EL.cream, display: "flex", flexDirection: "column" }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={owner.bgDetail} alt="" className="absolute inset-0 h-full w-full object-cover" style={{ objectPosition: "50% 45%" }} />
      <div className="absolute inset-0" style={{ backgroundColor: EL.char, opacity: 0.84 }} />
      <Texture id={id} h={FEED_H} />

      <div className="relative flex flex-1 flex-col" style={{ padding: `${PAD}px ${PAD}px 52px` }}>
        <div className="flex items-center justify-between" style={{ gap: 24 }}>
          <div className="flex items-center" style={{ gap: 16 }}>
            <ElementIcon element={session.element} size={52} id={`${id}-icon`} />
            <span style={{ fontFamily: EL_FONT.display, fontWeight: 400, fontSize: 32, lineHeight: 1.3, color }}>โจทย์{session.elementTh}</span>
          </div>
          <Lockup scale={0.82} />
        </div>

        <h1 className="m-0" style={{ marginTop: 48, fontFamily: EL_FONT.display, fontWeight: 400, fontSize: 64, lineHeight: 1.35 }}>
          <ThaiRuns text={`“${problem.titleTh}”`} />
        </h1>

        <div style={{ marginTop: 40, display: "flex", flexDirection: "column", gap: 22 }}>
          {problem.bodyTh.split("\n\n").map((para) => (
            <p key={para.slice(0, 16)} className="m-0" style={{ fontFamily: EL_FONT.display, fontWeight: 300, fontSize: 32, lineHeight: 1.6, color: EL_GROUND.secondary }}>
              <ThaiRuns text={para} />
            </p>
          ))}
        </div>

        {problem.askTh ? (
          <div style={{ marginTop: 44, borderLeft: `4px solid ${color}`, paddingLeft: 26 }}>
            <p className="m-0" style={{ fontFamily: EL_FONT.display, fontWeight: 400, fontSize: 34, lineHeight: 1.4, color }}>สิ่งที่อยากให้ทีมคิด</p>
            <p className="m-0" style={{ marginTop: 10, fontFamily: EL_FONT.display, fontWeight: 300, fontSize: 32, lineHeight: 1.6 }}>
              <ThaiRuns text={problem.askTh} />
            </p>
          </div>
        ) : null}

        <div className="flex-1" />

        <div className="flex items-end justify-between" style={{ gap: 28, borderTop: "1px solid rgba(243,239,230,0.28)", paddingTop: 28 }}>
          <div>
            <p className="m-0" style={{ fontFamily: EL_FONT.display, fontWeight: 400, fontSize: 36, lineHeight: 1.3 }}>{session.name}</p>
            <p className="m-0 whitespace-nowrap" style={{ marginTop: 10, fontFamily: EL_FONT.display, fontSize: 34, lineHeight: 1.3 }}>
              <span style={{ fontWeight: 300 }}>{session.talk ? "ทอล์ก + Q&A" : "Q&A"} {session.day} </span>
              <span style={{ fontWeight: 400, color: HIGHLIGHT }}>{session.time} น.</span>
            </p>
          </div>
          <LogoCard session={session} height={110} />
        </div>
      </div>

      <SponsorBand story={false} />
    </div>
  );
}

/**
 * One day's sessions on one poster (Big, 2026-12-07: "generate new poster for
 * announcing talks + q&a"), for the morning post: each session's time, who,
 * element and whether it opens with a talk. Same ground as the session
 * posters (dark, grain, cream Trirong) and the same sponsor band.
 */
export const QA_DAYS: { key: string; day: string; label: string }[] = [{ key: "mon7", day: "จ. 7 ธ.ค.", label: "วันนี้ จ. 7 ธ.ค." }];

function DayThumb({ session, size }: { session: QaSession; size: number }) {
  const color = session.element === "aether" ? EL.aetherLilac : ELEMENT_ICON_COLOR[session.element];
  const src = session.thumb ?? (session.slot.kind === "photo" ? session.slot.src : null);
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt="" width={size} height={size} style={{ display: "block", flex: "none", width: size, height: size, objectFit: "cover", borderRadius: "50%", border: `3px solid ${color}` }} />;
  }
  const inner = Math.round(size * 0.7);
  return (
    <div className="flex items-center justify-center" style={{ flex: "none", width: size, height: size, background: EL.cream, borderRadius: "50%", border: `3px solid ${color}`, boxSizing: "border-box" }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={session.slot.src} alt="" style={{ display: "block", maxWidth: inner, maxHeight: inner, objectFit: "contain" }} />
    </div>
  );
}

export function ElementalQaDayPoster({ dayKey, story = false, id }: { dayKey: string; story?: boolean; id: string }) {
  const day = QA_DAYS.find((d) => d.key === dayKey);
  if (!day) return null;
  const sessions = QA_SESSIONS.filter((q) => q.day === day.day);
  const H = story ? STORY_H : FEED_H;
  const thumb = story ? 180 : 150;
  return (
    <div id={id} className={`${trirong.variable} relative overflow-hidden`} style={{ width: W, height: H, backgroundColor: EL.char, color: EL.cream, display: "flex", flexDirection: "column" }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={scene("aether")} alt="" className="absolute inset-0 h-full w-full object-cover" />
      <div className="absolute inset-0" style={{ backgroundColor: EL.char, opacity: 0.8 }} />
      <Texture id={id} h={H} />

      <div className="relative flex flex-1 flex-col" style={{ padding: `${story ? 230 : PAD}px ${PAD}px ${story ? 64 : 52}px` }}>
        <Header story={story} title={OWNER_TALK_TITLE} />
        <p className="m-0" style={{ marginTop: story ? 72 : 40, fontFamily: EL_FONT.display, fontWeight: 400, fontSize: story ? 84 : 64, lineHeight: 1.25, color: HIGHLIGHT }}>
          {day.label}
        </p>

        <div style={{ marginTop: story ? 56 : 28, display: "flex", flexDirection: "column" }}>
          {sessions.map((q) => {
            const color = q.element === "aether" ? EL.aetherLilac : ELEMENT_ICON_COLOR[q.element];
            return (
              <div key={q.org} className="flex items-center" style={{ gap: 28, padding: story ? "34px 0" : "20px 0", borderTop: "1px solid rgba(243,239,230,0.24)" }}>
                <DayThumb session={q} size={thumb} />
                <div className="flex flex-col" style={{ minWidth: 0, flex: 1 }}>
                  <div className="flex items-baseline whitespace-nowrap" style={{ gap: 18, fontFamily: EL_FONT.display }}>
                    <span style={{ fontWeight: 400, fontSize: story ? 56 : 44, lineHeight: 1.25 }}>{q.time.split("–")[0]} น.</span>
                    <span style={{ fontWeight: 300, fontSize: story ? 32 : 26, lineHeight: 1.25, color }}>
                      {q.talk ? "ทอล์ก + Q&A" : "Q&A"} · {q.elementTh}
                    </span>
                  </div>
                  <p className="m-0" style={{ marginTop: 6, fontFamily: EL_FONT.display, fontWeight: 300, fontSize: story ? 40 : 34, lineHeight: 1.3, whiteSpace: "nowrap" }}>
                    {q.name}
                  </p>
                  <p className="m-0" style={{ marginTop: 4, fontFamily: EL_FONT.display, fontWeight: 300, fontSize: story ? 28 : 24, lineHeight: 1.4, color: EL_GROUND.secondary }}>
                    <ThaiRuns text={q.sub} />
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex-1" />

        <p className="m-0" style={{ fontFamily: EL_FONT.display, fontWeight: 400, fontSize: story ? 38 : 32, lineHeight: 1.4 }}>
          {SPEAKER_QA.lead}
        </p>
        <p className="m-0" style={{ marginTop: 8, fontFamily: EL_FONT.display, fontWeight: 300, fontSize: story ? 30 : 26, lineHeight: 1.5, color: EL_GROUND.secondary }}>
          {LINK_LINE[0]}ที่{" "}
          <span style={{ fontFamily: EL_FONT.mono, fontSize: story ? 26 : 22, color: HIGHLIGHT }}>{MENTORS_URL}</span>
          <br />
          {LINK_LINE[1]?.trim()}
        </p>
      </div>

      <SponsorBand story={story} />
    </div>
  );
}
