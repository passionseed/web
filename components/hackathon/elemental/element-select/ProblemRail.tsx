"use client";

import Image from "next/image";
import type { LucideIcon } from "lucide-react";
import { BookOpen, Flag, Lock, Megaphone, Play, UserRound } from "lucide-react";

import { EL_FONT } from "@/components/hackathon/poster/elemental/brand";

import type { BoardColumn, BoardTile } from "../problem-owners";
import { SELECT_COPY } from "./copy";
import styles from "./element-select.module.css";

const CARD = "flex h-[9.5rem] w-full flex-col justify-between gap-3 border border-[#f3efe6]/15 bg-[#0c0d0c]/80 p-4 text-left";

function Label({ icon: Icon, color, children }: { icon: LucideIcon; color?: string; children: React.ReactNode }) {
  return (
    <span className="inline-flex min-w-0 items-center gap-1.5 text-xs" style={{ color, fontFamily: EL_FONT.body }}>
      <Icon aria-hidden="true" className="h-3.5 w-3.5 shrink-0" strokeWidth={2.25} />
      <span className="truncate">{children}</span>
    </span>
  );
}

function Title({ children }: { children: React.ReactNode }) {
  return (
    <span className="line-clamp-3 text-lg text-[#faf8f4]" style={{ fontFamily: EL_FONT.display, fontWeight: 300, lineHeight: 1.3 }}>
      {children}
    </span>
  );
}

function Card({ column, tile, onOpen }: { column: BoardColumn; tile: BoardTile; onOpen: (key: string) => void }) {
  const { chapter, detail } = column;
  if (tile.kind === "starter") {
    return (
      <button type="button" onClick={() => onOpen(tile.key)} className={`${CARD} transition-colors hover:bg-[#161715]`}>
        <Label icon={Flag} color={chapter.color}>
          {SELECT_COPY.starter}
        </Label>
        <Title>{detail.ctaTh}</Title>
        <Label icon={BookOpen} color="#cfc9bd">
          {SELECT_COPY.cases(detail.cases.length)}
        </Label>
      </button>
    );
  }
  if (tile.kind === "owner") {
    const p = tile.problem;
    return (
      <button type="button" onClick={() => onOpen(tile.key)} className={`${CARD} transition-colors hover:bg-[#161715]`}>
        <Label icon={Megaphone} color={chapter.color}>
          {p.newsClip ? SELECT_COPY.newsClip : SELECT_COPY.owner}
        </Label>
        <Title>{p.titleTh}</Title>
        <span className="flex items-center justify-between gap-3 text-xs text-[#cfc9bd]" style={{ fontFamily: EL_FONT.body }}>
          {p.photo ? (
            <span className="inline-flex min-w-0 items-center gap-2">
              <Image src={p.photo} alt="" width={28} height={28} className="h-7 w-7 shrink-0 object-cover" />
              <span className="truncate text-[#e6e1d7]">{p.ownerTh}</span>
            </span>
          ) : (
            <Label icon={UserRound}>{p.ownerTh}</Label>
          )}
          {p.clip ? (
            <Label icon={Play} color={chapter.color}>
              คลิป
            </Label>
          ) : null}
        </span>
      </button>
    );
  }
  return (
    <div className={`${CARD} justify-end text-[#f3efe6]/55`}>
      <Lock aria-hidden="true" className="h-5 w-5 text-[#f3efe6]/45" />
      <span className="text-sm" style={{ fontFamily: EL_FONT.body }}>
        {SELECT_COPY.waiting(detail.owner?.name)}
      </span>
    </div>
  );
}

/**
 * The element's problems as a strip of cards: the starter, then each problem
 * owner's, the same tiles as /hackathon/elemental/problems. A card opens the
 * board's own sheet over the page. data-noswipe: sliding the strip never
 * changes the element.
 */
export function ProblemRail({ column, onOpen }: { column: BoardColumn; onOpen: (key: string) => void }) {
  const open = column.tiles.filter((t) => t.kind !== "locked").length;
  return (
    <section data-noswipe aria-label={SELECT_COPY.problems} className={styles.rise}>
      <h2 className="flex items-baseline gap-2 px-5 text-sm text-[#e6e1d7] lg:px-0" style={{ fontFamily: EL_FONT.body }}>
        {SELECT_COPY.problems}
        <span className="text-xs text-[#f3efe6]/55" style={{ fontFamily: EL_FONT.mono }}>
          {open}
        </span>
      </h2>
      <ul className={`${styles.rail} mt-3 flex snap-x snap-mandatory scroll-px-5 gap-3 overflow-x-auto px-5 lg:scroll-px-0 lg:px-0`}>
        {column.tiles.map((tile) => (
          <li key={tile.key} className="w-[76vw] max-w-[18rem] shrink-0 snap-start lg:w-[17rem]">
            <Card column={column} tile={tile} onOpen={onOpen} />
          </li>
        ))}
      </ul>
      <p className="mt-2 px-5 text-xs text-[#f3efe6]/55 lg:px-0" style={{ fontFamily: EL_FONT.body }}>
        {SELECT_COPY.anyProblem}
      </p>
    </section>
  );
}
