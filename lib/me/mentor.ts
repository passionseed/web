/** A mentor's home: who needs them, in what order. Pure. */

import { stationByN } from "@/lib/content/shift-high";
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

/** A team has no page of its own for mentors yet, so every row opens the review page. */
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
  return { known: true, waiting, stuck, session, discord, links: [{ href: REVIEW, label: "ทุกทีม" }, ...links] };
}
