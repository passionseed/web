/** A mentor's home: who needs them, in what order. Pure. DRAFT Thai. */

import { stationByN } from "@/lib/content/shift-high";
import { STOPS } from "@/lib/content/shift-high/stops";
import { bangkokToday } from "@/lib/content/shift-cohort";
import { lastSend, LAST_STOP, type LoopTeam, unanswered } from "@/lib/shift-high/loop";
import { LOOP_ROUTES } from "@/lib/shift-high/loopRoutes";
import { LAST_STATION } from "@/lib/shift-high/teams";

import type { MeLink, MentorHome, MentorRow } from "./types";
import { ago } from "./when";

export type MentorFacts = {
  teams: { id: string; name: string; station: number; dangerSince: string | null; dangerNote: string | null }[];
  /** Answers waiting for a review, oldest first. */
  pending: { teamId: string; station: number; submittedAt: string }[];
  discord: string | null;
};

const REVIEW = "/shift-high/mentor/teams";

const waited = (iso: string, now: Date) => {
  const when = ago(iso, now);
  return when === "วันนี้" ? "ส่งมาวันนี้" : `ส่งมา${when.startsWith("เมื่อ") ? "" : " "}${when}`;
};

/** Today's tables. A team has no page of its own for mentors yet, so every row opens the review page. */
export function mentorFromTeams({ teams, pending, discord }: MentorFacts, session: string | null, links: MeLink[], now: Date): MentorHome {
  const byId = new Map(teams.map((t) => [t.id, t]));
  // A team that worked ahead has two answers waiting; mentors review the lower one first.
  const first = new Map<string, MentorFacts["pending"][number]>();
  for (const p of pending) {
    const seen = first.get(p.teamId);
    if (!seen || p.station < seen.station) first.set(p.teamId, p);
  }
  const waiting: MentorRow[] = [...first.values()]
    .sort((a, b) => Date.parse(a.submittedAt) - Date.parse(b.submittedAt))
    .flatMap((p) => {
      const team = byId.get(p.teamId);
      if (!team) return [];
      return [{ key: p.teamId, team: team.name, where: `สถานี ${p.station} จาก ${LAST_STATION}`, detail: stationByN(p.station)?.question ?? null, when: waited(p.submittedAt, now), href: REVIEW }];
    });
  const stuck: MentorRow[] = teams
    .filter((t) => t.dangerSince)
    .sort((a, b) => Date.parse(a.dangerSince!) - Date.parse(b.dangerSince!))
    .map((t) => ({ key: t.id, team: t.name, where: `สถานี ${t.station} จาก ${LAST_STATION}`, detail: t.dangerNote, when: `จอดมาตั้งแต่ ${ago(t.dangerSince!, now)}`, href: REVIEW }));
  return { known: true, waiting, tonight: [], stuck, session, discord, links: [{ href: REVIEW, label: "ทุกทีม" }, ...links] };
}

/** The loop model. A team shows once: stuck before tonight's talk before unanswered work, as in mentorQueue. */
export function mentorFromLoop(teams: readonly LoopTeam[], discord: string | null, session: string | null, links: MeLink[], now: Date): MentorHome {
  const row = (team: LoopTeam, when: string | null): MentorRow => ({
    key: team.id,
    team: team.name,
    where: `สถานี ${team.stop} จาก ${LAST_STOP}`,
    detail: unanswered(team)?.help ?? lastSend(team)?.changed ?? STOPS[team.stop - 1].question,
    when,
    href: LOOP_ROUTES.brief(team.id),
  });
  const today = bangkokToday(now);
  const free = teams.filter((team) => !team.stuck);
  return {
    known: true,
    waiting: free
      .filter((team) => !team.talk && unanswered(team))
      .sort((a, b) => Date.parse(unanswered(a)!.at) - Date.parse(unanswered(b)!.at))
      .map((team) => row(team, waited(unanswered(team)!.at, now))),
    tonight: free
      .filter((team) => team.talk && bangkokToday(new Date(team.talk.at)) === today)
      .sort((a, b) => Date.parse(a.talk!.at) - Date.parse(b.talk!.at))
      .map((team) => row(team, "19:00")),
    stuck: teams.filter((team) => team.stuck).map((team) => row(team, null)),
    session,
    discord,
    links: [{ href: LOOP_ROUTES.queue, label: "คิวทั้งหมด" }, ...links],
  };
}
