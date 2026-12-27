"use client";

import type { CSSProperties } from "react";

import { EL, EL_FONT } from "@/components/hackathon/poster/elemental/brand";
import type { TeamNameStyle } from "@/lib/hackathon/elemental/team-style";

import { Fine, Tag } from "../share/ui";
import { StyledTeamName } from "../team-style/StyledTeamName";
import styles from "./board.module.css";

/**
 * One team on the board, as the board draws it and as the team editor
 * previews it (TeamEditor shows the team's own row with the draft name).
 * Board names and schools only: never a person's name, and no counts (Big,
 * 2026-12-02: the board ranks by approved Instagram Story proof). Ranks are
 * Trirong. The team name is the only loud thing; the first rank is in
 * flameCore. Ground surface only.
 */

// copy: placeholder — Angpao rewrites
export const ROW_COPY = {
  rankTeam: "อันดับ · ทีม",
  unranked: "ยังไม่ลงสตอรี่ IG",
  solo: "มาคนเดียว",
  you: "ทีมคุณ",
  noName: "ยังไม่มีชื่อ",
  rank: (rank: number) => `อันดับ ${rank}`,
  noRank: "ยังไม่มีอันดับ",
};

export type BoardRowEntry = {
  key: string;
  /** Null: listed but not ranked yet (no approved Story proof). */
  rank: number | null;
  name: string | null;
  style: TeamNameStyle;
  schools: string[];
  solo: boolean;
};

const fine: CSSProperties = { fontFamily: EL_FONT.body, fontSize: 13, lineHeight: "20px", color: "var(--el-fine)" };

const trirong = (weight: 200 | 300 | 400, size: number): CSSProperties => ({ fontFamily: EL_FONT.display, fontWeight: weight, fontSize: size, lineHeight: 1 });

function Schools({ entry, you }: { entry: BoardRowEntry; you: boolean }) {
  const shown = entry.schools.slice(0, 2);
  const more = entry.schools.length - shown.length;
  const text = shown.length ? shown.join(" · ") : entry.solo ? ROW_COPY.solo : "";
  if (!text && !you) return null;
  return (
    <div className="mt-1 flex min-w-0 items-baseline gap-2">
      {you && (
        <Tag tone="action" className="shrink-0">
          {ROW_COPY.you}
        </Tag>
      )}
      {/* Not <Fine>: its text-wrap: pretty would undo truncate's nowrap. */}
      {text && (
        <span className="min-w-0 truncate" style={fine}>
          {text}
        </span>
      )}
      {more > 0 && (
        <Fine as="span" className="shrink-0">
          +{more}
        </Fine>
      )}
    </div>
  );
}

export function BoardRow({
  entry,
  you = false,
  pinned = false,
  as: El = "li",
  bare = false,
}: {
  entry: BoardRowEntry;
  you?: boolean;
  /** Your row on the board: pinned to the bottom while it's further down the list. */
  pinned?: boolean;
  as?: "li" | "div";
  /** No rule under it and no id (the editor's preview, which has its own frame). */
  bare?: boolean;
}) {
  const top = entry.rank !== null && entry.rank <= 3;
  const first = entry.rank === 1;
  const rowCls = `${bare ? "" : "border-b"} ${you ? styles.you : ""} ${you && pinned ? styles.pinned : ""}`;
  const id = bare ? undefined : entry.key;
  const name = (
    <StyledTeamName
      name={entry.name}
      style={entry.style}
      placeholder={ROW_COPY.noName}
      className="block"
      sizeStyle={top ? { fontSize: first ? 36 : 30, lineHeight: 1.3 } : { fontSize: 22, lineHeight: 1.4 }}
    />
  );

  if (top) {
    return (
      <El id={id} className={`scroll-mt-24 px-3 py-5 sm:px-4 ${rowCls}`} style={{ borderColor: "var(--el-rule)" }}>
        <div className="grid grid-cols-[2.75rem_minmax(0,1fr)] gap-x-3 sm:grid-cols-[3.25rem_minmax(0,1fr)] sm:items-center sm:gap-x-6">
          <span
            className="pt-1 tabular-nums"
            style={{ ...trirong(200, 48), color: first ? EL.flameCore : "var(--el-number)" }}
            aria-label={ROW_COPY.rank(entry.rank as number)}
          >
            {entry.rank}
          </span>
          <div className="min-w-0">
            {name}
            <Schools entry={entry} you={you} />
          </div>
        </div>
      </El>
    );
  }

  return (
    <El
      id={id}
      className={`scroll-mt-24 grid grid-cols-[2rem_minmax(0,1fr)] items-baseline gap-x-3 px-3 py-4 sm:px-4 ${rowCls}`}
      style={{ borderColor: "var(--el-rule)" }}
    >
      <span
        className="tabular-nums"
        style={{ ...trirong(300, 20), color: "var(--el-secondary)" }}
        aria-label={entry.rank !== null ? ROW_COPY.rank(entry.rank) : ROW_COPY.noRank}
      >
        {entry.rank ?? "–"}
      </span>
      <div className="min-w-0">
        {name}
        <Schools entry={entry} you={you} />
      </div>
    </El>
  );
}

/** The label over the ranked rows from fourth place down, or over the unranked rows. */
export function RestHeader({ as: El = "li", label }: { as?: "li" | "div"; label?: string }) {
  return (
    <El aria-hidden="true" className="border-b px-3 pb-2 pt-8 sm:px-4" style={{ borderColor: "var(--el-rule)" }}>
      <Tag>{label ?? ROW_COPY.rankTeam}</Tag>
    </El>
  );
}
