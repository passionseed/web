/**
 * What a mentor is told, when, and who hears it. Pure rules, no sending: the preview only shows them.
 * A ping carries the team's name and its stop, never a student's name or words, and links to the page
 * that has the rest. The Thai is a DRAFT until Big rewrites it.
 */
import { CHECKER } from "@/lib/content/shift-high/safety";

import { BREAKS, type LoopTeam, placesToCheck, plusMinutes, unanswered } from "./loop";
import { LOOP_ROUTES } from "./loopRoutes";

/** Nobody's phone rings from 22:00 to 08:00, Bangkok time. An assumption: Big hasn't said. */
export const QUIET = { from: 22, to: 8 } as const;
/** How long a team waits before every mentor hears about it, not only its own. */
export const LATE_HOURS = 24;

export type Ping = {
  kind: "stuck" | "sent" | "late" | "place";
  team: LoopTeam;
  /** Who is mentioned by name. Empty: every mentor. */
  to: string[];
  text: string;
  /** What the button says, and the page it opens. */
  button: string;
  href: string;
  /** When it goes out, after any quiet hours. */
  at: string;
};

const nextDay = (date: string) => new Date(Date.parse(`${date}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);

/** When a ping for something that happened at `at` goes out: at once, or at 08:00 on the next working day. */
export function sendAt(at: string): string {
  const local = plusMinutes(at, 0);
  const today = local.slice(0, 10);
  const hour = Number(local.slice(11, 13));
  let date = hour >= QUIET.from ? nextDay(today) : today;
  while (BREAKS.some((rest) => date >= rest.from && date <= rest.to)) date = nextDay(date);
  return date === today && hour >= QUIET.to ? local : `${date}T${String(QUIET.to).padStart(2, "0")}:00:00.000+07:00`;
}

/** When every mentor is told that a team is still waiting. Null: it is not, or it has a talk booked. */
function lateAt(team: LoopTeam): string | null {
  const send = unanswered(team);
  return send && !team.talk ? sendAt(plusMinutes(send.at, LATE_HOURS * 60)) : null;
}

/** Whether a team has waited so long that it is every mentor's business. */
export function isLate(team: LoopTeam, now: string): boolean {
  const at = lateAt(team);
  return at !== null && new Date(at) <= new Date(now);
}

/** Every ping the teams have caused so far, the newest first. `clock` tells the time for a team: the made-up ones live in different weeks. */
export function pingsFor(teams: readonly LoopTeam[], clock: (team: LoopTeam) => string): Ping[] {
  const pings = teams.flatMap((team) => {
    const now = clock(team);
    const open = { team, to: team.mentors, button: "เปิดดูทีม", href: LOOP_ROUTES.brief(team.id) };
    const list: Ping[] = [];
    const send = unanswered(team);
    if (team.stuck) list.push({ ...open, kind: "stuck", text: `${team.name} ติดอยู่ที่สถานี ${team.stop} ขอให้พี่ช่วย`, at: sendAt(now) });
    if (send) {
      const text = send.status === "waiting" ? `${team.name} รอพี่บอกว่าผ่านสถานี ${send.stop} ไหม` : `${team.name} ส่งงานสถานี ${send.stop} แล้ว`;
      list.push({ ...open, kind: "sent", text, at: sendAt(send.at) });
    }
    const late = lateAt(team);
    if (late && isLate(team, now)) list.push({ ...open, kind: "late", to: [], text: `${team.name} รอมาเกิน 1 วันแล้ว ใครว่างช่วยดูหน่อย`, at: late });
    return list;
  });
  const places = placesToCheck(teams).map(
    (team): Ping => ({
      kind: "place",
      team,
      to: [CHECKER],
      text: `${team.name} อยากไปหาพาร์ตเนอร์ รอตรวจที่ก่อน`,
      button: "ตรวจที่",
      href: LOOP_ROUTES.place(team.id),
      at: sendAt(team.sends.at(-1)?.at ?? clock(team)),
    }),
  );
  return [...pings, ...places].sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
}
