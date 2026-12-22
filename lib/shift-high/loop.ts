/**
 * The SHIFT High loop: work, send, talk, note, work again. Pure rules, no database, no React.
 * PREVIEW ONLY for now (/shift-high/loop, made-up teams). What the real version needs:
 * docs/features/shift-high-loop.md.
 */
import { STOPS } from "@/lib/content/shift-high/stops";

/**
 * Stops where the ship waits for a mentor's yes. Everywhere else the team moves on the moment it
 * sends (Big hasn't decided yet, 22 Dec). To make every stop wait, list all seven here.
 */
export const APPROVAL_STOPS: readonly number[] = [7];

export const LAST_STOP = STOPS.length;
export const LINE_MAX = 280;
/** A talk is one adult with a whole team: never with a single student. */
export const TALK_MIN_STUDENTS = 2;

export type Done = "yes" | "partly" | "no";

export type Send = {
  stop: number;
  at: string;
  /** The words of what the team circled on its board. */
  work: string[];
  /** The sticky note: what the team thought first, and what changed its mind. */
  changed: string;
  /** What it wants help with, in its own words. Null: nothing for now. */
  help: string | null;
  /** The one thing agreed last time, and whether the team did it. */
  lastThing: { text: string; done: Done } | null;
  status: "sent" | "waiting" | "approved" | "returned";
};

export type Note = {
  stop: number;
  at: string;
  mentor: string;
  saw: string;
  better: string;
  question: string;
  oneThing: string;
  /** Whether the mentor saw each of the stop's two checks. */
  seen: [boolean, boolean];
};

export type Slot = { at: string; kind: "evening" | "session" };

export type LoopTeam = {
  id: string;
  name: string;
  goal: string;
  /** First names only: students are minors. */
  people: string[];
  stop: number;
  finished: boolean;
  /** Parked in the black hole: mentors see it first. */
  stuck: boolean;
  /** Someone came back by themselves (stop 6). */
  green: boolean;
  /** The one thing before the next talk. The mentor's note sets it; the team may replace it. */
  focus: { text: string; by: "note" | "team" } | null;
  /** Oldest first. */
  sends: Send[];
  notes: Note[];
  talk: Slot | null;
};

const last = <T,>(list: readonly T[]): T | undefined => list[list.length - 1];
export const lastSend = (team: LoopTeam): Send | undefined => last(team.sends);
export const lastNote = (team: LoopTeam): Note | undefined => last(team.notes);

/** What the team works on now: the one thing agreed, or else the stop's own first step. */
export function focusOf(team: LoopTeam): string {
  return team.focus?.text ?? STOPS[team.stop - 1].seed.now;
}

/** The latest send no mentor has written about yet. */
export function unanswered(team: LoopTeam): Send | undefined {
  const send = lastSend(team);
  const note = lastNote(team);
  return send && (!note || send.at > note.at) ? send : undefined;
}

export type NextStep = "finished" | "send" | "book" | "talk";

/** The one main button on the team's page. */
export function nextStep(team: LoopTeam): NextStep {
  if (team.finished) return "finished";
  if (team.talk) return "talk";
  return unanswered(team) ? "book" : "send";
}

/** Checks of past stops the newest note there did not see. The ship never goes back; these stay open instead. */
export function openChecks(team: LoopTeam): { stop: number; check: string }[] {
  const newest = new Map(team.notes.map((note) => [note.stop, note]));
  return [...newest.values()]
    .filter((note) => note.stop < team.stop)
    .flatMap((note) => STOPS[note.stop - 1].checks.filter((_, i) => !note.seen[i]).map((check) => ({ stop: note.stop, check })));
}

export function sendWork(team: LoopTeam, input: Pick<Send, "work" | "changed" | "help"> & { done: Done }, at: string): LoopTeam {
  const waits = APPROVAL_STOPS.includes(team.stop);
  const { done, ...rest } = input;
  const send: Send = { ...rest, stop: team.stop, at, lastThing: team.focus && { text: team.focus.text, done }, status: waits ? "waiting" : "sent" };
  return { ...team, sends: [...team.sends, send], stop: waits ? team.stop : Math.min(team.stop + 1, LAST_STOP), focus: null };
}

/** A mentor's note closes the talk and sets the one thing. It also answers a send that waits for a yes. */
export function writeNote(team: LoopTeam, input: Omit<Note, "stop" | "at"> & { green: boolean }, at: string): LoopTeam {
  const { green, ...lines } = input;
  const send = lastSend(team);
  const note: Note = { ...lines, stop: send?.stop ?? team.stop, at };
  const next: LoopTeam = {
    ...team,
    notes: [...team.notes, note],
    focus: { text: lines.oneThing, by: "note" },
    talk: null,
    stuck: false,
    green: team.green || green,
  };
  if (send?.status !== "waiting") return next;
  const approved = lines.seen.every(Boolean);
  const sends = [...team.sends.slice(0, -1), { ...send, status: approved ? ("approved" as const) : ("returned" as const) }];
  if (!approved) return { ...next, sends };
  const finished = send.stop === LAST_STOP;
  return { ...next, sends, finished, stop: finished ? LAST_STOP : send.stop + 1 };
}

// ---- booking

const DAY_MS = 86_400_000;
/** Monday, Wednesday, Saturday (0 is Sunday). */
const SESSION_DAYS = [1, 3, 6];

/** Bangkok has no summer time, so its wall clock is always UTC+7. */
const bangkok = (at: Date) => new Date(at.getTime() + 7 * 3_600_000);

/**
 * The next `days` days a team can talk. An ordinary day has one 19:00 talk; on a session day the
 * team talks during the session, which has room for everyone. A team of one has no 19:00 talks,
 * because that would leave an adult alone with a student.
 */
export function openSlots(now: string, taken: readonly string[], students: number, days = 7): Slot[] {
  const start = new Date(now);
  const slots: Slot[] = [];
  for (let i = 0; i < days; i++) {
    const day = bangkok(new Date(start.getTime() + i * DAY_MS));
    const at = `${day.toISOString().slice(0, 10)}T19:00:00+07:00`;
    if (new Date(at) <= start) continue;
    if (SESSION_DAYS.includes(day.getUTCDay())) slots.push({ at, kind: "session" });
    else if (students >= TALK_MIN_STUDENTS && !taken.includes(at)) slots.push({ at, kind: "evening" });
  }
  return slots;
}

export function dayLabel(at: string): string {
  return new Date(at).toLocaleDateString("th-TH", { weekday: "long", day: "numeric", month: "short", timeZone: "Asia/Bangkok" });
}

export function slotLabel(slot: Slot): string {
  return slot.kind === "evening" ? `${dayLabel(slot.at)} 19:00` : `${dayLabel(slot.at)} ในคาบ`;
}

// ---- the mentors' queue

/** Stuck teams first, then talks by time, then work nobody has answered, oldest first. Others are left out. */
export function mentorQueue(teams: readonly LoopTeam[]): LoopTeam[] {
  const rank = (team: LoopTeam) => {
    if (team.stuck) return "0";
    if (team.talk) return `1${team.talk.at}`;
    return `2${unanswered(team)?.at}`;
  };
  return teams.filter((team) => team.stuck || team.talk || unanswered(team)).sort((a, b) => rank(a).localeCompare(rank(b)));
}
