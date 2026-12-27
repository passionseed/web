"use client";

import { useEffect, useState, type CSSProperties } from "react";

import { EL_FONT } from "@/components/hackathon/poster/elemental/brand";
import { ELEMENT_COLOURS } from "@/bot/assets/elemental/sprites";
import { ELEMENT_LABELS } from "@/lib/elemental/core/elements";
import { MIN_SCORERS, OPEN_UNTIL, RANK_COPY } from "@/lib/hackathon/elemental/island-rank";
import type { IslandRankPayload, PublicRankRow } from "@/lib/hackathon/elemental/island-rank-board";

import { Body, EditorialLink, Fine, H2, Tag } from "../share/ui";

/**
 * The live hackathon ranking at the top of the public team board (Big,
 * 2026-12-07): the island's ranks 1-20 above a solid cut line (Demo Day),
 * ranks 21-30 dashed and dimmer (not closed yet), then counts only. Copy is
 * the island's (RANK_COPY). Ranks, project names and elements only: never a
 * score, a note or a staff name. Asks for the ranking again every 60 s
 * while the tab is visible, and keeps the last good list if a read fails.
 */

export const LIVE_RANK_POLL_MS = 60_000;
const RANK_URL = "/api/hackathon/elemental/island-rank";

const COPY = {
  updated: (time: string) => `อัปเดต ${time}`,
  cutOpen: `เส้น ${OPEN_UNTIL} ทีม`,
  unrated: (n: number) => `ยังไม่มีอันดับ ${n} ทีม รอคะแนนให้ครบ ${MIN_SCORERS} คน`,
  unavailable: "โหลดอันดับไม่ได้ตอนนี้ หน้านี้จะลองใหม่เอง",
  island: "ดูเกาะ",
};

const rule = "var(--el-rule)";
const rankFont: CSSProperties = { fontFamily: EL_FONT.display, fontWeight: 400, fontSize: 20, lineHeight: 1 };
const zoneFont: CSSProperties = { fontFamily: EL_FONT.body, fontWeight: 600, fontSize: 16, lineHeight: "24px" };

const bangkokTime = (iso: string) =>
  new Intl.DateTimeFormat("th-TH", { timeZone: "Asia/Bangkok", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));

function Row({ row, dim }: { row: PublicRankRow; dim: boolean }) {
  return (
    <li
      className="grid grid-cols-[44px_minmax(0,1fr)_auto] items-center gap-3 border-b py-3"
      style={{ borderColor: rule, borderBottomStyle: dim ? "dashed" : "solid", color: dim ? "var(--el-secondary)" : undefined }}
      data-rank={row.rank}
    >
      <span style={rankFont}>{row.rank}</span>
      <Body as="span" className="min-w-0 [overflow-wrap:anywhere]">
        {row.projectName}
      </Body>
      <span className="inline-flex items-center gap-2 whitespace-nowrap" style={{ fontFamily: EL_FONT.body, fontSize: 14 }}>
        <span aria-hidden="true" className="size-2.5 shrink-0" style={{ backgroundColor: ELEMENT_COLOURS[row.element].cloth }} />
        {ELEMENT_LABELS[row.element].th}
      </span>
    </li>
  );
}

function CutLine({ label }: { label: string }) {
  return (
    <p role="separator" aria-label={label} className="mt-3 flex items-center gap-2">
      <span className="flex-1 border-t-2" style={{ borderColor: "var(--el-text)" }} />
      <Tag tone="text" bracket={false}>
        {label}
      </Tag>
      <span className="flex-1 border-t-2" style={{ borderColor: "var(--el-text)" }} />
    </p>
  );
}

export function LiveRanking({ initial, poll = true }: { initial: IslandRankPayload; poll?: boolean }) {
  const [data, setData] = useState(initial);

  useEffect(() => {
    if (!poll) return;
    let stopped = false;
    const load = async () => {
      if (document.hidden) return;
      try {
        const res = await fetch(RANK_URL, { cache: "no-store" });
        if (!res.ok) return;
        const next = (await res.json()) as IslandRankPayload;
        // A failed read keeps the last good list on screen.
        if (!stopped && next.state === "live") setData(next);
      } catch {
      }
    };
    const timer = setInterval(load, LIVE_RANK_POLL_MS);
    const onVisible = () => {
      if (!document.hidden) void load();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stopped = true;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [poll]);

  return (
    <section aria-labelledby="live-ranking" data-testid="live-ranking">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <H2 id="live-ranking">{RANK_COPY.heading}</H2>
        <div className="flex items-baseline gap-4">
          {data.state === "live" && (
            <Tag>
              <span suppressHydrationWarning>{COPY.updated(bangkokTime(data.updatedAt))}</span>
            </Tag>
          )}
          <EditorialLink href="/hackathon/island" size="sm">
            {COPY.island}
          </EditorialLink>
        </div>
      </div>
      <Body secondary className="mt-2">
        {RANK_COPY.how}
      </Body>

      {data.state === "unavailable" ? (
        <div className="mt-6 border-y py-5" style={{ borderColor: rule }} role="status">
          <Body>{COPY.unavailable}</Body>
        </div>
      ) : data.onsite.length + data.open.length === 0 ? (
        <div className="mt-6 border-t pt-5" style={{ borderColor: rule }}>
          <Body>{RANK_COPY.none}</Body>
        </div>
      ) : (
        <>
          <h3 className="mt-6 pb-2" style={zoneFont}>
            {RANK_COPY.onsiteTitle}
          </h3>
          <ol className="border-t" style={{ borderColor: rule }} aria-label={RANK_COPY.onsiteTitle}>
            {data.onsite.map((row) => (
              <Row key={row.slot} row={row} dim={false} />
            ))}
          </ol>
          {data.open.length > 0 || data.rest > 0 ? <CutLine label={RANK_COPY.cutLine} /> : null}
          {data.open.length > 0 && (
            <>
              <h3 className="mt-5" style={zoneFont}>
                {RANK_COPY.openTitle}
              </h3>
              <Body secondary className="mb-2">
                {RANK_COPY.openBody}
              </Body>
              <ol className="border-t border-dashed" style={{ borderColor: rule }} aria-label={RANK_COPY.openTitle}>
                {data.open.map((row) => (
                  <Row key={row.slot} row={row} dim />
                ))}
              </ol>
            </>
          )}
          {data.rest > 0 && (
            <>
              <CutLine label={COPY.cutOpen} />
              <Fine className="mt-3">{RANK_COPY.rest(data.rest)}</Fine>
            </>
          )}
        </>
      )}
      {data.state === "live" && data.unrated > 0 && <Fine className="mt-3">{COPY.unrated(data.unrated)}</Fine>}
      <Fine className="mt-3">{RANK_COPY.prizes}</Fine>
    </section>
  );
}
