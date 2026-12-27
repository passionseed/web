"use client";

import { useEffect, useState, type ReactNode } from "react";

import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { STORY_PROOF_MIN_VIEWS } from "@/lib/hackathon/elemental/story-proof";
import { type LeaderboardPayload, type PublicBoardEntry } from "@/lib/hackathon/elemental/team-style-board";
import { BOARD_POLL_MS, BOARD_YOU_KEY, type BoardYou } from "@/lib/hackathon/elemental/team-style-phase";

import { Body, EditorialLink, Fine, H1, H2, Page, PrimaryButton, SkyBand, StickyBar, Tag } from "../share/ui";
import { BoardRow, RestHeader } from "./BoardRow";

/**
 * The public team board, on the landing's dark ground: the sky band and its
 * title, a Space Mono update stamp, then one row per team with 1px rules.
 * Big, 2026-12-02: no counts. Teams whose Instagram Story proof staff
 * approved are ranked in approval order (the first three larger, #1 in
 * flameCore); named teams without one follow, unranked. Board names and
 * school names only: never a person's name. Opened from a pay
 * page in the same tab, it marks that team's row (a 2px flameCore rule and
 * [ทีมคุณ]) and pins it above the sticky bar while it's further down. While
 * live and visible it asks for the board again every BOARD_POLL_MS. After
 * sign-up close it shows the frozen final standings.
 * Needs trirong and teamStyleFonts on a wrapper. With `live` (the live
 * hackathon ranking, Big 2026-12-07), that goes on top and this board sits
 * below it under its own heading, as the pre-event board.
 */

// copy: placeholder — Angpao rewrites
const COPY = {
  title: "กระดานทีม",
  lead: "ทีมที่ลงสตอรี่ IG แล้ว",
  explain: `ทีมที่มีคนในทีมลงสตอรี่ IG ครบ ${STORY_PROOF_MIN_VIEWS} วิว ส่งรูปหลักฐาน และทีมงานตรวจแล้ว ได้อันดับตามลำดับที่ตรวจผ่าน`,
  updated: (time: string) => `อัปเดต ${time}`,
  final: (when: string) => `ผลสุดท้าย · นับถึง ${when}`,
  youOff: "ทีมคุณยังไม่ขึ้นกระดาน",
  youNeedName: "ตั้งชื่อบนกระดานก่อน แล้วทีมจะขึ้นกระดานทันที",
  youSetName: "ตั้งชื่อทีม",
  shareMine: "ส่งลิงก์ของฉัน",
  signUp: "สมัคร",
  emptyTitle: "ยังไม่มีทีมบนกระดาน",
  empty: "ทีมแรกที่ตั้งชื่อ ขึ้นกระดานทันที",
  emptyFinal: "ไม่มีทีมบนกระดาน",
  soonTitle: "เปิดเร็วๆ นี้",
  soon: "กระดานนี้จะโชว์ทีมที่ลงสตอรี่ IG แล้ว",
  unavailable: "โหลดกระดานไม่ได้ตอนนี้ หน้านี้จะลองใหม่เอง",
  joinTitle: "อยากให้ทีมขึ้นกระดาน",
  join: "ตั้งชื่อทีมบนกระดานที่หน้าของฉัน ทีมขึ้นกระดานทันที",
  joinStory: `ใครในทีมลงสตอรี่ IG ให้ครบ ${STORY_PROOF_MIN_VIEWS} วิว แล้วส่งรูปหลักฐาน ทีมงานตรวจผ่านแล้ว ทีมได้อันดับ และปลดล็อกสี ฟอนต์ เอฟเฟกต์ของชื่อทีมทุกแบบ`,
  joinNote: "ทีมงานซ่อนชื่อที่ไม่เหมาะสมได้",
  unranked: "ยังไม่ลงสตอรี่ IG",
  finalNote: "ปิดรับสมัครแล้ว ตัวเลขหยุดนับ ทีมงานซ่อนชื่อที่ไม่เหมาะสมได้",
  back: `หน้า ${ELEMENTAL.edition} Hackathon`,
  lobby: "ห้องรอ",
  liveRank: (rank: number) => `ทีมคุณขึ้นอันดับ ${rank}`,
  liveLead: "อันดับระหว่างแฮกกาธอน อัปเดตทุกนาที",
  preTitle: "กระดานก่อนงาน (ผลสุดท้าย)",
  preBody: "อันดับชวนเพื่อนและลงสตอรี่ IG ก่อนเริ่มแฮกกาธอน ปิดแล้ว ไม่นับรวมกับอันดับด้านบน",
};

const bangkok = (iso: string, opts: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("th-TH", { timeZone: "Asia/Bangkok", ...opts }).format(new Date(iso));

/** The pay page's note in this tab, if any. */
function readYou(): BoardYou | null {
  try {
    const raw = sessionStorage.getItem(BOARD_YOU_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as Partial<BoardYou>;
    return typeof v.key === "string"
      ? {
          key: v.key,
          shareHref: v.shareHref ?? null,
          payHref: v.payHref ?? null,
          editHref: v.editHref ?? null,
          devices: Number(v.devices) || 0,
          named: Boolean(v.named),
        }
      : null;
  } catch {
    return null;
  }
}

/** Demo only: the next unranked team's Story proof is approved and it takes the next rank. */
function simulateTick(teams: PublicBoardEntry[]): PublicBoardEntry[] {
  const ranked = teams.filter((t) => t.rank !== null);
  const unranked = teams.filter((t) => t.rank === null);
  if (!unranked.length) return teams;
  const [next, ...rest] = unranked;
  return [...ranked, { ...next, rank: ranked.length + 1 }, ...rest];
}

export function LeaderboardView({
  initial,
  poll,
  you: youProp,
  simulate = false,
  lobbyHref = "/hackathon/elemental/lobby",
  live,
}: {
  initial: LeaderboardPayload;
  poll: boolean;
  you?: BoardYou | null;
  /** The waiting room (its demo on the demo page). */
  lobbyHref?: string;
  /** Demo only: numbers change every few seconds, to see the motion. */
  simulate?: boolean;
  /** The live hackathon ranking, shown above this board. */
  live?: ReactNode;
}) {
  const [data, setData] = useState(initial);
  const [you, setYou] = useState<BoardYou | null>(youProp ?? null);
  const [announce, setAnnounce] = useState("");

  useEffect(() => {
    if (youProp === undefined) setYou(readYou());
  }, [youProp]);

  useEffect(() => {
    if (!poll) return;
    let stopped = false;
    const load = async () => {
      if (document.hidden) return;
      try {
        const res = await fetch("/api/hackathon/elemental/leaderboard", { cache: "no-store" });
        if (!res.ok) return;
        const next = (await res.json()) as LeaderboardPayload;
        if (!stopped) setData(next);
      } catch {
        // Keep the last numbers; the next tick tries again.
      }
    };
    const timer = setInterval(load, BOARD_POLL_MS);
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

  useEffect(() => {
    if (!simulate) return;
    const timer = setInterval(() => {
      setData((d) => ({ ...d, teams: simulateTick(d.teams), updatedAt: new Date().toISOString() }));
    }, 3500);
    return () => clearInterval(timer);
  }, [simulate]);

  const youKey = you?.key ?? null;
  const youEntry = youKey ? (data.teams.find((t) => t.key === youKey) ?? null) : null;

  // Screen readers hear only your team's change, in one line (not the whole board on every poll).
  const [lastYou, setLastYou] = useState<PublicBoardEntry | null>(youEntry);
  if (youEntry !== lastYou && youEntry?.rank !== lastYou?.rank) {
    if (youEntry?.rank != null && lastYou && lastYou.rank === null) setAnnounce(COPY.liveRank(youEntry.rank));
    setLastYou(youEntry);
  }

  const final = data.state === "final";
  const listed = data.state === "live" || data.state === "final";
  const top = data.teams.filter((t) => t.rank !== null && t.rank <= 3);
  const rest = data.teams.filter((t) => t.rank !== null && t.rank > 3);
  const unranked = data.teams.filter((t) => t.rank === null);

  const bar =
    final || data.state === "unavailable" ? null : you?.shareHref && data.state === "live" ? (
      <StickyBar>
        <PrimaryButton href={you.shareHref} icon="share" full>
          {COPY.shareMine}
        </PrimaryButton>
      </StickyBar>
    ) : !you ? (
      <StickyBar>
        <PrimaryButton href="/hackathon/join" full arrow>
          {COPY.signUp}
        </PrimaryButton>
      </StickyBar>
    ) : null;

  return (
    <Page
      surface="ground"
      // Opened from a pay page in this tab: "← หน้าของฉัน" goes back to it (its own URL, from sessionStorage, never this page's).
      back={you?.payHref ? { href: you.payHref } : undefined}
      sky={<SkyBand title={<H1 board>{COPY.title}</H1>} lead={live ? COPY.liveLead : COPY.lead} />}
      bar={bar}
    >
      {live && (
        <>
          {live}
          <div className="mb-6 mt-14 border-t pt-8" style={{ borderColor: "var(--el-rule)" }}>
            <H2>{COPY.preTitle}</H2>
            <Body secondary className="mt-2">
              {COPY.preBody}
            </Body>
          </div>
        </>
      )}
      <p className="sr-only" aria-live="polite">
        {announce}
      </p>

      {data.state === "soon" ? (
        <Soon />
      ) : (
        <>
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            {final ? (
              <Tag tone="action">
                <span suppressHydrationWarning>{COPY.final(bangkok(data.countedUntil, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }))}</span>
              </Tag>
            ) : data.state === "live" ? (
              <Tag>
                <span suppressHydrationWarning>{COPY.updated(bangkok(data.updatedAt, { hour: "2-digit", minute: "2-digit" }))}</span>
              </Tag>
            ) : (
              <span />
            )}
            <EditorialLink href={lobbyHref} size="sm">
              {COPY.lobby}
            </EditorialLink>
          </div>

          {you && !youEntry && data.state !== "unavailable" && <YouOffBoard you={you} final={final} />}

          {data.state === "unavailable" ? (
            <div className="mt-8 border-y py-5" style={{ borderColor: "var(--el-rule)" }} role="status">
              <Body>{COPY.unavailable}</Body>
            </div>
          ) : listed && data.teams.length === 0 ? (
            <div className="mt-8 border-t pt-6" style={{ borderColor: "var(--el-rule)" }}>
              <H2>{final ? COPY.emptyFinal : COPY.emptyTitle}</H2>
              {!final && <Body secondary className="mt-2">{COPY.empty}</Body>}
            </div>
          ) : (
            <ol className="-mx-3 mt-8 border-t sm:-mx-4" style={{ borderColor: "var(--el-rule)" }} aria-label={COPY.title}>
              {top.map((t) => (
                <BoardRow key={t.key} entry={t} you={t.key === youKey} pinned />
              ))}
              {rest.length > 0 && <RestHeader />}
              {rest.map((t) => (
                <BoardRow key={t.key} entry={t} you={t.key === youKey} pinned />
              ))}
              {unranked.length > 0 && <RestHeader label={COPY.unranked} />}
              {unranked.map((t) => (
                <BoardRow key={t.key} entry={t} you={t.key === youKey} pinned />
              ))}
            </ol>
          )}

          {final ? (
            <div className="mt-10 border-t pt-6" style={{ borderColor: "var(--el-rule)" }}>
              <Body secondary>{COPY.explain}</Body>
              <Fine className="mt-2">{COPY.finalNote}</Fine>
            </div>
          ) : (
            data.state === "live" && <HowToJoin you={you} />
          )}
        </>
      )}
    </Page>
  );
}

/** Opened from a pay page whose team isn't listed yet: what's missing, and where to fix it. */
function YouOffBoard({ you, final }: { you: BoardYou; final: boolean }) {
  const needName = !you.named;
  const editHref = you.editHref ?? you.payHref;
  return (
    <div className="mt-8 py-4 pl-4 pr-3" style={{ boxShadow: "inset 2px 0 0 var(--el-action)", backgroundColor: "#121311" }}>
      <div className="flex items-baseline gap-2">
        <Tag tone="action">ทีมคุณ</Tag>
        <Body as="span">{COPY.youOff}</Body>
      </div>
      {needName && (
        <Body secondary className="mt-1">
          {COPY.youNeedName}
        </Body>
      )}
      {needName && editHref && !final && (
        <EditorialLink href={editHref} size="md" tone="action" className="mt-3">
          {COPY.youSetName}
        </EditorialLink>
      )}
    </div>
  );
}

/** Live, at the bottom: how a team gets on, how it gets a rank (an approved Story) and what that unlocks. */
function HowToJoin({ you }: { you: BoardYou | null }) {
  return (
    <section className="mt-14 border-t pt-8" style={{ borderColor: "var(--el-rule)" }}>
      <H2>{COPY.joinTitle}</H2>
      {!you?.named && <Body className="mt-3">{COPY.join}</Body>}
      <Body className="mt-4">{COPY.joinStory}</Body>
      <Fine className="mt-2">{COPY.joinNote}</Fine>
    </section>
  );
}

function Soon() {
  return (
    <div className="border-y py-6" style={{ borderColor: "var(--el-rule)" }}>
      <H2>{COPY.soonTitle}</H2>
      <Body secondary className="mt-2">
        {COPY.soon}
      </Body>
      <EditorialLink href="/hackathon/elemental" size="md" className="mt-4">
        {COPY.back}
      </EditorialLink>
    </div>
  );
}
