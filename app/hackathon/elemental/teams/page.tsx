import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

import { ELEMENT_CHAPTERS, elementLabel } from "@/components/hackathon/elemental/media";
import { StaffMenu } from "@/components/hackathon/elemental/staff/StaffMenu";
import { MentorGate } from "@/components/hackathon/elemental/team-evidence/MentorGate";
import { EL_FONT, EL_GROUND as G } from "@/components/hackathon/poster/elemental/brand";
import type { RankZone } from "@/lib/hackathon/elemental/island-rank";
import { teamNotesHref } from "@/lib/hackathon/elemental/team-notes";
import { byElement, quietFor, STANDINGS_COPY as C, type Contact, type Standing } from "@/lib/hackathon/elemental/team-standings";
import { extractDiscordIdentity } from "@/lib/projectseed/discord";
import { ELEMENTAL_EVENT_EDITION } from "@/lib/supabase/elemental";
import { checkMentorAccess } from "@/lib/supabase/elemental-mentor-access";
import { loadTeamStandings } from "@/lib/supabase/elemental-team-standings";
import { createClient } from "@/utils/supabase/server";

// Scores and boards change by the minute.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "ภาพรวมทุกทีม | Elemental Hackathon",
  robots: { index: false, follow: false },
};

const PATH = "/hackathon/elemental/teams";

/** `menu` only once the access check has passed: a refused visitor gets the gate alone. */
function Shell({ children, menu = false }: { children: ReactNode; menu?: boolean }) {
  return (
    <main className="min-h-screen" style={{ background: G.bg, color: G.text, fontFamily: EL_FONT.body }}>
      <div className="mx-auto max-w-[760px] px-5 pb-16 pt-6" lang="th">
        {menu && <StaffMenu current="teams" className="mb-6" />}
        <p className="text-[15px]" style={{ fontFamily: EL_FONT.mono, color: G.fine }}>
          Elemental Hackathon
        </p>
        <h1 className="mt-2 text-[30px] leading-[1.25]" style={{ fontFamily: EL_FONT.display, fontWeight: 300 }}>
          {C.title}
        </h1>
        {children}
      </div>
    </main>
  );
}

/**
 * /hackathon/elemental/teams: every live team for staff and mentors (Big,
 * 2026-12-07). Same access check as the team boards (Host, Safety, Helper,
 * Mentor on Discord, or a site admin). Island rank order, the cut lines, each
 * team's staff score, evidence and last board activity, who already talked to
 * it (a mentor talk or a note), and filters: the teams invited to the Demo Day
 * (?show=demo, from elemental_teams.demo_day_invited_at), teams to check on first
 * (?show=lag), teams talked to but still without a rank (?show=talked) and
 * teams the viewer talked to but has not scored (?show=mine). Each row links to the team's notes page, where staff
 * write a memo or a message the bot posts in the team's channel, and to its board.
 */
type Show = "all" | "demo" | "now" | "next" | "lag" | "talked" | "mine";

const FILTERS: Record<Exclude<Show, "all">, (s: Standing) => boolean> = {
  demo: (s) => s.demoDay,
  now: (s) => s.talkingNow !== null,
  next: (s) => s.nextTalk !== null,
  lag: (s) => s.lag.length > 0,
  talked: (s) => s.talkedUngraded,
  mine: (s) => s.youOwe,
};

function parseShow(raw: string | string[] | undefined): Show {
  const v = Array.isArray(raw) ? raw[0] : raw;
  return v === "demo" || v === "now" || v === "next" || v === "lag" || v === "talked" || v === "mine" ? v : "all";
}

export default async function TeamStandingsPage({ searchParams }: { searchParams: Promise<{ show?: string | string[] }> }) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const access = await checkMentorAccess(user, ELEMENTAL_EVENT_EDITION);
  if (!access.ok) {
    return (
      <Shell>
        <MentorGate reason={access.reason} path={PATH} />
      </Shell>
    );
  }

  const show = parseShow((await searchParams).show);
  const now = new Date();
  // access.ok means user is signed in.
  const viewer = user ? { userId: user.id, discordId: extractDiscordIdentity(user)?.userId ?? null } : null;
  const load = await loadTeamStandings(now, viewer);
  const standings = load?.rows ?? null;

  return (
    <Shell menu>
      <p className="mt-2 text-[16px] leading-[1.5]" style={{ color: G.secondary }}>
        {C.lead}
      </p>
      <p className="mt-1 text-[15px] leading-[1.5]" style={{ color: G.fine }}>
        {C.rule}
      </p>
      {standings === null ? (
        <p className="mt-8 px-4 py-3 text-[17px]" style={{ border: `1px solid ${G.error}` }} role="alert">
          {C.failed}
        </p>
      ) : (
        <>
          {load && load.gaps.length > 0 && (
            <p className="mt-6 px-4 py-3 text-[16px] leading-[1.5]" style={{ border: `1px solid ${G.error}` }} role="status">
              {C.gaps(load.gaps.includes("talks"), load.gaps.includes("notes"))}
            </p>
          )}
          <Tabs show={show} standings={standings} />
          <StandingsList standings={show === "all" ? standings : standings.filter(FILTERS[show])} nowMs={now.getTime()} show={show} />
        </>
      )}
    </Shell>
  );
}

function Tabs({ show, standings }: { show: Show; standings: Standing[] }) {
  const demo = standings.filter(FILTERS.demo).length;
  const tabs: { key: Show; label: string; n: number }[] = [
    { key: "all", label: C.all, n: standings.length },
    // Hidden until staff have marked the invited teams.
    ...(demo > 0 || show === "demo" ? [{ key: "demo" as const, label: C.demoDayTab, n: demo }] : []),
    { key: "now", label: C.talkingNowTab, n: standings.filter(FILTERS.now).length },
    { key: "next", label: C.upcomingTab, n: standings.filter(FILTERS.next).length },
    { key: "lag", label: C.lagging, n: standings.filter(FILTERS.lag).length },
    { key: "talked", label: C.talkedUngraded, n: standings.filter(FILTERS.talked).length },
    { key: "mine", label: C.youOwe, n: standings.filter(FILTERS.mine).length },
  ];
  return (
    <nav className="-mx-5 mt-6 overflow-x-auto px-5" aria-label={C.title}>
      <ul className="flex gap-2">
        {tabs.map((t) => {
          const on = t.key === show;
          return (
            <li key={t.key} className="flex-none">
              <Link
                href={t.key === "all" ? PATH : `${PATH}?show=${t.key}`}
                aria-current={on ? "page" : undefined}
                className="inline-flex min-h-[44px] items-center gap-2 px-3 text-[16px]"
                style={{ border: `1px solid ${on ? G.outline : G.rule}`, color: on ? G.text : G.secondary }}
              >
                {t.label}
                <span className="tabular-nums" style={{ color: G.fine }}>
                  {t.n}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

type Group = { key: string; title: string; rows: Standing[] };

function groupsOf(standings: readonly Standing[], show: Show): Group[] {
  // The Demo Day teams are picked per element at the qualifying pitch, not by the island rank: one section per element, no rank zones.
  if (show === "demo") {
    return byElement(standings).map((g) => ({
      key: g.element,
      title: C.demoDayElement(elementLabel(ELEMENT_CHAPTERS.find((c) => c.key === g.element)?.th ?? g.element), g.rows.length),
      rows: g.rows,
    }));
  }
  const keys: (RankZone | "unrated")[] = ["onsite", "open", "rest", "unrated"];
  return keys
    .map((key) => ({
      key,
      title: key === "unrated" ? C.unrated : C.zone[key],
      rows: standings.filter((s) => (key === "unrated" ? s.zone === null : s.zone === key)),
    }))
    .filter((g) => g.rows.length > 0);
}

const EMPTY: Record<Show, string> = { all: C.noTeams, demo: C.noDemoDay, now: C.noTalkingNow, next: C.noUpcoming, lag: C.noLagging, talked: C.noTalkedUngraded, mine: C.noYouOwe };

function StandingsList({ standings, nowMs, show }: { standings: Standing[]; nowMs: number; show: Show }) {
  if (standings.length === 0) {
    return (
      <p className="mt-6 text-[17px]" style={{ color: G.secondary }}>
        {EMPTY[show]}
      </p>
    );
  }
  return (
    <div className="mt-4">
      {show === "demo" && (
        <p className="mt-6 text-[16px] leading-[1.5]" style={{ color: G.secondary }}>
          {C.demoDayTitle}
        </p>
      )}
      {groupsOf(standings, show).map((g) => (
        <section key={g.key} className="mt-6 border-t pt-4" style={{ borderColor: G.rule }}>
          <h2 className="text-[17px]" style={{ fontWeight: 500, color: G.secondary }}>
            {g.title}
          </h2>
          <ol className="mt-2">
            {g.rows.map((s) => (
              <Row key={s.plot} s={s} nowMs={nowMs} show={show} />
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}

function Row({ s, nowMs, show }: { s: Standing; nowMs: number; show: Show }) {
  const color = ELEMENT_CHAPTERS.find((c) => c.key === s.element)?.color ?? G.outline;
  return (
    <li className="flex items-start gap-3 border-b py-3" style={{ borderColor: G.rule }}>
      <span className="w-9 flex-none pt-0.5 text-right text-[20px] tabular-nums" style={{ fontFamily: EL_FONT.mono, color: s.rank ? G.number : G.fine }}>
        {s.rank ?? "–"}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[14px]" style={{ fontFamily: EL_FONT.mono, color }}>
          {s.plot}
        </p>
        <p className="break-words text-[18px] leading-[1.35]" style={{ fontWeight: 500 }}>
          {s.teamId ? (
            <Link href={teamNotesHref(s.teamId)} className="underline-offset-4 hover:underline">
              {s.label}
            </Link>
          ) : (
            s.label
          )}
        </p>
        <p className="mt-1 text-[15px] tabular-nums" style={{ color: G.secondary }}>
          {C.scoreLine(s.average, s.scorers)} · {C.columns(s.counted)} · {quietFor(s.lastEdited, nowMs)}
          {s.lag.map((r) => (
            <Badge key={r}>{C.lagBadge[r]}</Badge>
          ))}
          {s.youOwe ? <Badge>{C.youOweBadge}</Badge> : s.talkedUngraded && <Badge>{C.needsScore}</Badge>}
          {s.demoDay && show !== "demo" && <Tag>{C.demoDayBadge}</Tag>}
        </p>
        <TalkLine s={s} />
        {s.contacts.length > 0 && <Contacts contacts={s.contacts} />}
        <p className="mt-1 flex flex-wrap gap-x-4 text-[15px]">
          {s.teamId && (
            <Link href={teamNotesHref(s.teamId)} className="inline-flex min-h-[40px] items-center underline underline-offset-4" style={{ color: G.text }}>
              {C.notes}
            </Link>
          )}
          {s.boardHref && (
            <a href={s.boardHref} target="_blank" rel="noreferrer" className="inline-flex min-h-[40px] items-center underline underline-offset-4" style={{ color: G.secondary }}>
              {C.board}
            </a>
          )}
        </p>
      </div>
    </li>
  );
}

function Badge({ children }: { children: ReactNode }) {
  return (
    <span className="ml-2 inline-block px-1.5 py-0.5 text-[13px]" style={{ border: `1px solid ${G.error}`, color: G.text }}>
      {children}
    </span>
  );
}

/** A plain fact about the team, not a warning: the Badge's red outline is for teams to check on. */
function Tag({ children }: { children: ReactNode }) {
  return (
    <span className="ml-2 inline-block px-1.5 py-0.5 text-[13px]" style={{ border: `1px solid ${G.outline}`, color: G.text }}>
      {children}
    </span>
  );
}

/** Who already talked to the team, newest first: the viewer's own entries in full weight. */
function Contacts({ contacts }: { contacts: readonly Contact[] }) {
  return (
    <p className="mt-1 text-[15px] leading-[1.5]" style={{ color: G.secondary }}>
      {C.talkedWith}{" "}
      {contacts.map((c, i) => (
        <span key={`${c.kind}-${c.name}-${i}`} style={c.mine ? { color: G.text, fontWeight: 500 } : undefined}>
          {i > 0 && ", "}
          {c.name} ({C.contactKind[c.kind]})
        </span>
      ))}
    </p>
  );
}

const TALK_TIME = new Intl.DateTimeFormat("th-TH", { timeZone: "Asia/Bangkok", weekday: "short", hour: "2-digit", minute: "2-digit" });

/** A talk on now, else the next one: the viewer's own in full weight. */
function TalkLine({ s }: { s: Standing }) {
  if (s.talkingNow) {
    return (
      <p className="mt-1 text-[15px]" style={{ color: G.number, fontWeight: s.talkingNow.mine ? 500 : 400 }}>
        ● {C.talkingNow(s.talkingNow.mentor)}
      </p>
    );
  }
  if (!s.nextTalk) return null;
  const t = s.nextTalk;
  return (
    <p className="mt-1 text-[15px] tabular-nums" style={{ color: t.mine ? G.text : G.secondary, fontWeight: t.mine ? 500 : 400 }}>
      {C.nextTalk(TALK_TIME.format(new Date(t.at)), t.mentor, t.status === "pending")}
    </p>
  );
}
