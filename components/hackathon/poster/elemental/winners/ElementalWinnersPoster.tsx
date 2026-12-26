import type { ReactNode } from "react";

import { trirong } from "@/components/hackathon/elemental/fonts";

import { EL, EL_FONT, EL_GROUND } from "../brand";
import { ELEMENT_ICON_COLOR, ElementIcon, type ElementIconKey } from "../element-icons";
import { FEED_H, HIGHLIGHT, Header, PAD, STORY_H, SponsorBand, Texture, VEIL, W, scene } from "../qa/ElementalQaPoster";

/**
 * Elemental Hackathon winner posters (Big, 2026-12-12: "Create the posters"),
 * for the IG and Discord feed (1080x1350), plus one sheet with every winner
 * (feed and Story). Same look as the owner Q&A posters: the element's scene
 * under a dark veil, film grain, cream Trirong, the sponsor band.
 *
 * Winners: as Big shared them on 2026-12-12 (brain
 * private/hackathon-december-2026.md#winners). Only the three overall winners
 * came with an element; the five element prizes carry their own element.
 * Prize amounts: brain numbers.md (Angpao, 2026-11-24), worded as on the
 * Demo Day cheques. No student names, only team names.
 */

const DATE_LINE = "Demo Day · 12 ธันวาคม 2569 · CSII";
const TITLE = "ประกาศผลรางวัล";

export type Winner = {
  id: string;
  /** "รางวัลชนะเลิศ", "รางวัลธาตุน้ำ", ... */
  prize: string;
  /** Short label for the summary sheet. */
  short: string;
  team: string;
  element: ElementIconKey;
  elementTh: string;
  amount: string;
  unit: string;
  /** The cash and credit split, when there is one. */
  detail?: string;
  overall: boolean;
};

const ELEMENT_TH: Record<ElementIconKey, string> = {
  earth: "ธาตุดิน",
  water: "ธาตุน้ำ",
  air: "ธาตุลม",
  fire: "ธาตุไฟ",
  aether: "ธาตุอีเธอร์",
};

const el = (element: ElementIconKey) => ({ element, elementTh: ELEMENT_TH[element] });
const ELEMENT_PRIZE = { amount: "500", unit: "บาท เครดิต Claude", overall: false } as const;

export const WINNERS: Winner[] = [
  { id: "overall-1", prize: "รางวัลชนะเลิศ", short: "ชนะเลิศ", team: "Primadon", ...el("air"), amount: "10,000", unit: "บาท", detail: "เงินสด 7,000 บาท + เครดิต Claude 3,000 บาท", overall: true },
  { id: "overall-2", prize: "รองชนะเลิศอันดับ 1", short: "รองฯ อันดับ 1", team: "NambahWon", ...el("aether"), amount: "5,500", unit: "บาท", detail: "เงินสด 3,000 บาท + เครดิต Claude 2,500 บาท", overall: true },
  { id: "overall-3", prize: "รองชนะเลิศอันดับ 2", short: "รองฯ อันดับ 2", team: "วัตถุดิบทำลาบ", ...el("aether"), amount: "2,000", unit: "บาท เครดิต Claude", overall: true },
  { id: "earth", prize: "รางวัลธาตุดิน", short: "ธาตุดิน", team: "เอาจริงจนปวดตด", ...el("earth"), ...ELEMENT_PRIZE },
  { id: "fire", prize: "รางวัลธาตุไฟ", short: "ธาตุไฟ", team: "RAI-SHARE", ...el("fire"), ...ELEMENT_PRIZE },
  { id: "water", prize: "รางวัลธาตุน้ำ", short: "ธาตุน้ำ", team: "มานอนอ้วน", ...el("water"), ...ELEMENT_PRIZE },
  { id: "air", prize: "รางวัลธาตุลม", short: "ธาตุลม", team: "Compul", ...el("air"), ...ELEMENT_PRIZE },
  { id: "aether", prize: "รางวัลธาตุอีเธอร์", short: "ธาตุอีเธอร์", team: "ลือวิแสด", ...el("aether"), ...ELEMENT_PRIZE },
];

/** Aether's violet is only about 3:1 on the veiled scene; its lilac is well over 4.5:1. */
const tint = (e: ElementIconKey) => (e === "aether" ? EL.aetherLilac : ELEMENT_ICON_COLOR[e]);

function Frame({ id, H, bg, story, children }: { id: string; H: number; bg: ElementIconKey; story: boolean; children: ReactNode }) {
  return (
    <div id={id} className={`${trirong.variable} relative overflow-hidden`} style={{ width: W, height: H, backgroundColor: EL.char, color: EL.cream, display: "flex", flexDirection: "column" }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={scene(bg)} alt="" className="absolute inset-0 h-full w-full object-cover" />
      <div className="absolute inset-0" style={{ backgroundColor: EL.char, opacity: VEIL }} />
      <div className="absolute inset-x-0 top-0" style={{ height: story ? 640 : 420, background: "linear-gradient(to bottom, rgba(30,28,26,0.55) 0%, rgba(30,28,26,0.4) 55%, rgba(30,28,26,0) 100%)" }} />
      {/* A lower shade, so the team name and prize stay clear over the busier scenes (Earth's pixel heap). */}
      <div className="absolute inset-x-0 bottom-0" style={{ height: "62%", background: "linear-gradient(to bottom, rgba(30,28,26,0) 0%, rgba(30,28,26,0.5) 35%, rgba(30,28,26,0.62) 100%)" }} />
      <Texture id={id} h={H} />
      <div className="relative flex flex-1 flex-col" style={{ padding: `${story ? 230 : PAD}px ${PAD}px ${story ? 64 : 52}px` }}>
        <Header story={story} title={TITLE} />
        {children}
      </div>
      <SponsorBand story={story} />
    </div>
  );
}

/** One winner: prize, element, team name, prize value. */
export function ElementalWinnerPoster({ winner, id }: { winner: Winner; id: string }) {
  const color = tint(winner.element);
  const long = winner.team.length > 11;
  return (
    <Frame id={id} H={FEED_H} bg={winner.element} story={false}>
      <div style={{ marginTop: 44, borderTop: "1px solid rgba(243,239,230,0.28)", paddingTop: 44 }}>
        <p className="m-0" style={{ fontFamily: EL_FONT.display, fontWeight: 400, fontSize: winner.overall ? 64 : 56, lineHeight: 1.3, color: HIGHLIGHT }}>
          {winner.prize}
        </p>
        <div className="flex items-center" style={{ gap: 20, marginTop: 22 }}>
          <ElementIcon element={winner.element} size={64} id={`${id}-icon`} />
          <span style={{ fontFamily: EL_FONT.display, fontWeight: 400, fontSize: 36, lineHeight: 1.3, color }}>{winner.elementTh}</span>
        </div>
      </div>

      <div className="flex-1" />

      <p className="m-0" style={{ fontFamily: EL_FONT.display, fontWeight: 300, fontSize: 40, lineHeight: 1.3, color: EL_GROUND.secondary }}>
        ทีม
      </p>
      <h1 className="m-0" style={{ fontFamily: EL_FONT.display, fontWeight: 300, fontSize: long ? 104 : 128, lineHeight: 1.3, letterSpacing: "-0.01em", whiteSpace: "nowrap" }}>
        {winner.team}
      </h1>

      <div className="flex-1" />

      <div className="flex items-baseline whitespace-nowrap" style={{ gap: 18, fontFamily: EL_FONT.display }}>
        <span style={{ fontWeight: 400, fontSize: 96, lineHeight: 1.1, color: HIGHLIGHT }}>{winner.amount}</span>
        <span style={{ fontWeight: 300, fontSize: 36, lineHeight: 1.3, color: EL_GROUND.secondary }}>{winner.unit}</span>
      </div>
      {winner.detail ? (
        <p className="m-0" style={{ marginTop: 8, fontFamily: EL_FONT.display, fontWeight: 300, fontSize: 30, lineHeight: 1.4, color: EL_GROUND.secondary }}>
          {winner.detail}
        </p>
      ) : null}
      <p className="m-0" style={{ marginTop: 24, fontFamily: EL_FONT.mono, fontSize: 24, lineHeight: 1.4, color: EL_GROUND.fine }}>
        {DATE_LINE}
      </p>
    </Frame>
  );
}

/** Every winner on one sheet: the three overall prizes big, the five elements in a list. */
export function ElementalWinnersSummary({ id, story = false }: { id: string; story?: boolean }) {
  const H = story ? STORY_H : FEED_H;
  const overall = WINNERS.filter((w) => w.overall);
  const elements = WINNERS.filter((w) => !w.overall);
  return (
    <Frame id={id} H={H} bg="air" story={story}>
      <div style={{ marginTop: story ? 72 : 40, borderTop: "1px solid rgba(243,239,230,0.28)", paddingTop: story ? 52 : 32 }}>
        {overall.map((w, i) => (
          <div key={w.id} className="flex items-baseline justify-between whitespace-nowrap" style={{ gap: 24, marginTop: i ? (story ? 26 : 14) : 0, fontFamily: EL_FONT.display }}>
            <span style={{ fontWeight: 400, fontSize: story ? 40 : 32, lineHeight: 1.3, color: HIGHLIGHT, flex: "none" }}>{w.prize}</span>
            <span style={{ fontWeight: 300, fontSize: i === 0 ? (story ? 84 : 72) : story ? 64 : 54, lineHeight: 1.25 }}>{w.team}</span>
          </div>
        ))}
      </div>
      <div style={{ marginTop: story ? 60 : 32, borderTop: "1px solid rgba(243,239,230,0.18)", paddingTop: story ? 44 : 24 }}>
        {elements.map((w, i) => (
          <div key={w.id} className="flex items-center justify-between whitespace-nowrap" style={{ gap: 24, marginTop: i ? (story ? 30 : 16) : 0, fontFamily: EL_FONT.display }}>
            <span className="flex items-center" style={{ gap: 16, flex: "none" }}>
              <ElementIcon element={w.element} size={story ? 52 : 40} id={`${id}-${w.id}`} />
              <span style={{ fontWeight: 400, fontSize: story ? 38 : 30, lineHeight: 1.3, color: tint(w.element) }}>{w.prize}</span>
            </span>
            <span style={{ fontWeight: 300, fontSize: story ? 50 : 42, lineHeight: 1.3 }}>{w.team}</span>
          </div>
        ))}
      </div>
      <div className="flex-1" />
      <p className="m-0" style={{ fontFamily: EL_FONT.display, fontWeight: 400, fontSize: story ? 40 : 32, lineHeight: 1.4 }}>
        ยินดีด้วยกับทุกทีม และขอบคุณทุกทีมที่ลงมือทำจริง
      </p>
      <p className="m-0" style={{ marginTop: 12, fontFamily: EL_FONT.mono, fontSize: story ? 26 : 22, lineHeight: 1.4, color: EL_GROUND.fine }}>
        {DATE_LINE}
      </p>
    </Frame>
  );
}
