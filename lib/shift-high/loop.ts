/**
 * The SHIFT High loop: work, send, talk, note, work again. Pure rules, no database, no React.
 * PREVIEW ONLY for now (/shift-high/loop, made-up teams). What the real version needs:
 * docs/features/shift-high-loop.md.
 */
import { type Block, blockById, type BlockId } from "@/lib/content/shift-high/blocks";
import { dayAskAt, MAIN_DAYS, type Place, STOPS, STOPS_COPY, type Way } from "@/lib/content/shift-high/stops";

import { type Foundation, judgeBlock, riskiest, traceBack, type Verdict } from "./foundation";
import { cleanLine, type LassoElement } from "./teams";

/**
 * Stops where the ship waits for a mentor's yes. To make every stop wait, list all seven here.
 */
export const APPROVAL_STOPS: readonly number[] = [7];

/**
 * Stops the ship leaves only once the team has said when the main thing happened (dayAskAt). Work can
 * still be sent before that, to get help. A question for Big: with this list empty, a team moves on the
 * moment it sends.
 */
export const NEEDS_DAY: readonly number[] = [1, 2, 3, 4, 5, 6];

export const LAST_STOP = STOPS.length;
export const LINE_MAX = 280;
/** The one thing is the headline of the team's page, so it stays a headline. */
export const ONE_THING_MAX = 60;
/** How long a talk is. An assumption: Big hasn't said. */
export const TALK_MINUTES = 20;
/** A talk is one adult with a whole team: never with a single student. */
export const TALK_MIN_STUDENTS = 2;

/** A piece of a team's board, in board units (360 wide), as it was when the team sent it. */
export type BoardItem = LassoElement & { text: string; tone: "note" | "sketch" | "plain" };

/** What the team has built: a link anyone can open, and what its first screen shows. */
export type Product = { name: string; href: string; screen: { title: string; rows: string[]; button: string } };

export type Done = "yes" | "partly" | "no";

/** How it went when people tried the team's work. "cant": they could not finish, which says nothing about liking it. "none": nobody has tried it since the last time. */
export type Reaction = "good" | "lukewarm" | "bad" | "cant" | "none";

export type Focus = {
  text: string;
  /** The day the team said it would do it, in its own words. Null: not said. */
  when: string | null;
  by: "note" | "team";
  /** The block this strengthens, or null when it is simply the stop's next step. */
  block: BlockId | null;
};

export type Send = {
  /** The stop the work belongs to: the team's own, or an earlier one when it went back to a block. */
  stop: number;
  /** Set when the work strengthens an earlier block. The ship stays where it is. */
  block: BlockId | null;
  reaction: Reaction;
  /** What people did or said when they tried it, in the team's words. Null: nobody tried it. */
  happened: string | null;
  /** Who this is for, asked afresh with every answer, so a change of mind (or a mismatch) shows. */
  forWho: string;
  at: string;
  /** The words of what the team circled on its board. */
  work: string[];
  /** The circled pieces themselves, so a mentor can read them without opening the board. */
  board: BoardItem[];
  /** The sticky note: what the team thought first, and what changed its mind. Null: nobody has tried it yet, so there is a `plan` instead. */
  changed: string | null;
  /** What the team will test, with whom and when. Only when there was something to try and nobody has. */
  plan: string | null;
  /** The team's answer to the question in the last note. Null: no question, or no answer yet. */
  answer: string | null;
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
  /** The evidence the mentor has not seen yet. Not a fault. */
  unseen: string;
  question: string;
  oneThing: string;
  /** The day the team said it would do it. */
  when: string;
  /** The block the one thing strengthens. */
  block: BlockId | null;
  /** Whether the mentor saw each of the stop's two checks. Only where a mentor's yes is needed. */
  seen: [boolean, boolean] | null;
};

export type Slot = { at: string; kind: "evening" | "session"; /** The mentor who takes it; a session has all of them. */ mentorId: string | null };

export type LoopTeam = {
  id: string;
  name: string;
  goal: string;
  /** The real place that works with the team. Null: not found yet, which never stops a team. */
  place: Place | null;
  /** Who the team chose to start with, at a stop with two ways. Unset: not picked yet. */
  way?: Way["id"];
  /** When each stop's main thing happened, in the team's words. A step without one never shows as made. */
  proofs: Partial<Record<number, string>>;
  /** The stops whose main thing a mentor has marked as confirmed. Until then it is only what the team says. */
  confirmed: number[];
  /** Null until there is something to open. */
  product: Product | null;
  /** First names only: students are minors. */
  people: string[];
  /** Who looks after the team and hears when it needs something. Once it has one, never fewer than one. */
  mentors: string[];
  stop: number;
  finished: boolean;
  /** Parked in the black hole: mentors see it first. */
  stuck: boolean;
  /** Someone came back by themselves (stop 6). */
  green: boolean;
  /** The one thing before the next talk. The mentor's note sets it; the team may replace it. */
  focus: Focus | null;
  foundation: Foundation;
  /** Oldest first. */
  sends: Send[];
  notes: Note[];
  talk: Slot | null;
};

const last = <T,>(list: readonly T[]): T | undefined => list[list.length - 1];
export const lastSend = (team: LoopTeam): Send | undefined => last(team.sends);
export const lastNote = (team: LoopTeam): Note | undefined => last(team.notes);

/** What the team works on now: the one thing agreed, or else the stop's own. */
export function focusOf(team: LoopTeam): string {
  return team.focus?.text ?? STOPS[team.stop - 1].go;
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

/** The stop the team's next piece of work is for: an earlier one when it is fixing a block there. */
export function workStop(team: LoopTeam): number {
  const block = team.focus?.block;
  return block ? Math.min(blockById(block).stop, team.stop) : team.stop;
}

/** Whether the team has put something on its board that no mentor has been sent yet. */
export function hasNewWork(team: LoopTeam, added: readonly BoardItem[]): boolean {
  const sent = new Set(team.sends.flatMap((send) => send.board.map((item) => item.id)));
  return added.some((item) => !sent.has(item.id));
}

/** Set when the team went back from a later stop to a block it had already sent. */
export function repairOf(team: LoopTeam): Block | null {
  return team.focus?.block && workStop(team) < team.stop ? blockById(team.focus.block) : null;
}

/** How people took the work a block belongs to: the last time anyone tried it. Null: nobody has. */
export function outcomeOf(team: LoopTeam, block: Block): Reaction | null {
  return team.sends.filter((send) => send.stop === block.stop && send.reaction !== "none").at(-1)?.reaction ?? null;
}

/** The day the team wrote, or null when it left it empty or wrote that it has not happened yet. */
export function saidDay(text: string): string | null {
  const line = cleanLine(text, LINE_MAX);
  return line && /[\p{L}\p{N}]/u.test(line) && !/^(ยัง|ไม่(?!กี่))/.test(line) ? line : null;
}

/** What the ship is waiting to hear: the team sent work for its stop, but the main thing has not happened. Null: nothing. */
export function waitingFor(team: LoopTeam): string | null {
  const send = unanswered(team);
  if (!send || send.block || send.stop !== team.stop || !NEEDS_DAY.includes(team.stop) || team.proofs[team.stop]) return null;
  return dayAskAt(team.stop);
}

/** The team's own words about a block: what it wrote for it, or else the work it sent for that stop. Null: nothing yet. */
export function toldAbout(team: LoopTeam, block: Block): string | null {
  const { evidence } = team.foundation[block.id];
  if (evidence) return evidence.text;
  const send = last(team.sends.filter((item) => item.stop === block.stop));
  return send ? `ส่งแล้ว ${send.work.length} ชิ้น: ${send.happened ?? send.changed ?? send.work.join(" และ ")}` : null;
}

/** From this stop on there is something to try. Before it a team only talks and watches. */
export const FIRST_TRY = 3;

/** The stops whose main thing the team has said happened. */
export const provenStops = (team: LoopTeam): number[] => Object.keys(team.proofs).map(Number);

/** The day the team gave for a stop, and who says so. Null: no day yet. */
export function dayLine(team: LoopTeam, stop: number): string | null {
  const day = team.proofs[stop];
  const main = MAIN_DAYS[stop];
  if (!day || !main) return null;
  return `${team.confirmed.includes(stop) ? STOPS_COPY.says.mentor : STOPS_COPY.says.team}${main.fact}: ${day}`;
}

/** The days a mentor has not marked yet, the latest first. */
export const unconfirmed = (team: LoopTeam): number[] => provenStops(team).filter((stop) => !team.confirmed.includes(stop)).reverse();

/** How far a stop's work has come, from what was recorded and nothing else. */
export type StopRecord = { state: "none" | "sent" | "tried" | "seen"; /** The same in words, for anyone who cannot see the colours. */ words: string };

export function stopRecord(team: LoopTeam, stop: number): StopRecord {
  const sends = team.sends.filter((send) => send.stop === stop);
  const send = last(sends);
  if (!send) return { state: "none", words: "ยังไม่ได้ส่งงาน" };
  if (send.status === "approved") return { state: "seen", words: "ผ่านแล้ว" };
  const seen = team.notes.some((note) => note.stop === stop && note.at > send.at);
  const tried = sends.some((item) => item.reaction !== "none");
  const looked = seen ? "พี่ดูแล้ว" : "พี่ยังไม่ดู";
  // Nothing to try at the first stops, so a mentor's look is all there is to add.
  if (stop < FIRST_TRY) return { state: seen ? "seen" : "sent", words: `ส่งแล้ว ${looked}` };
  if (!tried) return { state: "sent", words: `ส่งแล้ว ยังไม่มีใครลอง ${looked}` };
  return { state: seen ? "seen" : "tried", words: `มีคนลองแล้ว ${looked}` };
}

/** Whether people's reaction says to look at the foundation rather than build more. */
export const poorReaction = (reaction: Reaction | undefined): boolean => reaction === "lukewarm" || reaction === "bad";

/**
 * The one block to look at, the same for the team and its mentor: the riskiest, or after a poor
 * reaction the one found by walking down from the product (`path`) to the roots. It reads only the
 * levels, so it can be wrong; the block a mentor picked in the last note goes before it. When people
 * could not finish, that is the product not working yet, not a weak root.
 */
export function weakPoint(team: LoopTeam): { block: Block; path: Block[] | null } {
  const picked = team.focus?.by === "note" && team.focus.block ? blockById(team.focus.block) : null;
  const works = blockById("works");
  if (lastSend(team)?.reaction === "cant" && works.stop <= team.stop) return { block: picked ?? works, path: null };
  if (!poorReaction(lastSend(team)?.reaction)) return { block: picked ?? riskiest(team.foundation, team.stop), path: null };
  const { path, fix } = traceBack(team.foundation, team.stop);
  return { block: picked ?? fix, path };
}

export function sendWork(team: LoopTeam, input: Pick<Send, "work" | "board" | "changed" | "plan" | "help" | "reaction" | "happened" | "forWho" | "answer"> & { done: Done; proof: string | null }, at: string): LoopTeam {
  const { done, proof, ...rest } = input;
  const stop = workStop(team);
  const wentBack = stop < team.stop;
  const waits = !wentBack && APPROVAL_STOPS.includes(stop);
  const send: Send = {
    ...rest,
    stop,
    block: wentBack ? (team.focus?.block ?? null) : null,
    at,
    lastThing: team.focus && { text: team.focus.text, done },
    status: waits ? "waiting" : "sent",
  };
  const unproven = NEEDS_DAY.includes(stop) && !proof && !team.proofs[stop];
  const moves = !wentBack && !waits && !unproven;
  // An agreed repair stays the team's one thing until a mentor has seen it or the team swaps it.
  const focus = wentBack ? team.focus : null;
  return { ...team, sends: [...team.sends, send], stop: moves ? Math.min(team.stop + 1, LAST_STOP) : team.stop, focus, proofs: proof ? { ...team.proofs, [stop]: proof } : team.proofs };
}

export type NoteInput = Omit<Note, "stop" | "at"> & {
  green: boolean;
  /** The stops whose main thing the mentor has now seen proof of. */
  confirmed: number[];
  /** What the mentor thinks of each block looked at in the talk. */
  verdicts: Partial<Record<BlockId, Pick<Verdict, "kind" | "why">>>;
};

/** A mentor's note closes the talk and sets the one thing. It also answers a send that waits for a yes. It is written after the talk, so never dated before it. */
export function writeNote(team: LoopTeam, input: NoteInput, now: string): LoopTeam {
  const { green, confirmed, verdicts, ...lines } = input;
  const talked = team.talk && plusMinutes(team.talk.at, TALK_MINUTES);
  const at = talked && talked > now ? talked : now;
  const send = lastSend(team);
  const note: Note = { ...lines, stop: send?.stop ?? team.stop, at };
  const judged = Object.entries(verdicts).reduce(
    (state, [id, verdict]) => judgeBlock(state, id as BlockId, { ...verdict, mentor: lines.mentor, at }),
    team.foundation,
  );
  const next: LoopTeam = {
    ...team,
    // Whoever talks to a team nobody looked after becomes its mentor.
    mentors: team.mentors.length > 0 ? team.mentors : [lines.mentor],
    notes: [...team.notes, note],
    focus: { text: lines.oneThing, when: lines.when, by: "note", block: lines.block },
    foundation: judged,
    talk: null,
    stuck: false,
    green: team.green || green,
    confirmed: [...team.confirmed, ...confirmed],
  };
  if (send?.status !== "waiting") return next;
  const approved = lines.seen?.every(Boolean) ?? false;
  const sends = [...team.sends.slice(0, -1), { ...send, status: approved ? ("approved" as const) : ("returned" as const) }];
  if (!approved) return { ...next, sends };
  const finished = send.stop === LAST_STOP;
  return { ...next, sends, finished, stop: finished ? LAST_STOP : send.stop + 1 };
}

// ---- booking

/** Days are 0 (Sunday) to 6. Add a mentor by adding a line. Big, 22 Dec: any evening except Sunday. */
export type Mentor = { id: string; name: string; evenings: readonly number[] };
export const MENTORS: readonly Mentor[] = [
  { id: "big", name: "พี่ Big", evenings: [1, 2, 3, 4, 5, 6] },
  { id: "angpao", name: "พี่ Angpao", evenings: [1, 2, 3, 4, 5, 6] },
];

/** Bangkok dates with no talks, both ends included. */
export const BREAKS: readonly { from: string; to: string }[] = [
  { from: "2026-12-28", to: "2027-01-03" },
  { from: "2027-01-30", to: "2027-02-01" },
];

const DAY_MS = 86_400_000;
/** Monday, Wednesday, Saturday. */
const SESSION_DAYS = [1, 3, 6];

/** The same Bangkok wall clock, some minutes on. */
export const plusMinutes = (at: string, minutes: number): string => bangkok(new Date(new Date(at).getTime() + minutes * 60_000)).toISOString().replace("Z", "+07:00");

/** Bangkok has no summer time, so its wall clock is always UTC+7. */
const bangkok = (at: Date) => new Date(at.getTime() + 7 * 3_600_000);

/**
 * The next `days` days a team can talk. On an ordinary evening each free mentor takes one team at
 * 19:00; on a session day the team talks during the session, which has room for everyone. A team of
 * one has no 19:00 talks, because that would leave an adult alone with a student.
 */
export function openSlots(now: string, taken: readonly Slot[], students: number, days = 7, mentors = MENTORS): Slot[] {
  const start = new Date(now);
  const slots: Slot[] = [];
  for (let i = 0; i < days; i++) {
    const day = bangkok(new Date(start.getTime() + i * DAY_MS));
    const date = day.toISOString().slice(0, 10);
    const at = `${date}T19:00:00+07:00`;
    if (new Date(at) <= start || BREAKS.some((rest) => date >= rest.from && date <= rest.to)) continue;
    const on = mentors.filter((mentor) => mentor.evenings.includes(day.getUTCDay()));
    if (on.length === 0) continue;
    if (SESSION_DAYS.includes(day.getUTCDay())) {
      slots.push({ at, kind: "session", mentorId: null });
      continue;
    }
    const free = on.find((mentor) => !taken.some((slot) => slot.at === at && slot.mentorId === mentor.id));
    if (free && students >= TALK_MIN_STUDENTS) slots.push({ at, kind: "evening", mentorId: free.id });
  }
  return slots;
}

export function dayLabel(at: string): string {
  return new Date(at).toLocaleDateString("th-TH", { weekday: "long", day: "numeric", month: "short", timeZone: "Asia/Bangkok" });
}

/** "19 ม.ค." */
export function shortDay(at: string): string {
  return new Date(at).toLocaleDateString("th-TH", { day: "numeric", month: "short", timeZone: "Asia/Bangkok" });
}

export function slotLabel(slot: Slot): string {
  return slot.kind === "evening" ? `${dayLabel(slot.at)} 19:00` : `${dayLabel(slot.at)} ในคาบ`;
}

// ---- the mentors' queue

/** Stuck teams first, then talks by time, then work nobody has answered, oldest first, then teams with no mentor yet. Others are left out. */
export function mentorQueue(teams: readonly LoopTeam[]): LoopTeam[] {
  const rank = (team: LoopTeam) => {
    if (team.stuck) return "0";
    if (team.talk) return `1${team.talk.at}`;
    const send = unanswered(team);
    return send ? `2${send.at}` : "3";
  };
  return teams.filter((team) => team.stuck || team.talk || unanswered(team) || team.mentors.length === 0).sort((a, b) => rank(a).localeCompare(rank(b)));
}

/** A mentor takes a team on, next to whoever already looks after it. */
export function lookAfter(team: LoopTeam, mentor: string): LoopTeam {
  return team.mentors.includes(mentor) ? team : { ...team, mentors: [...team.mentors, mentor] };
}

/** A mentor hands a team on. The last one stays until someone else has come in. */
export function stepBack(team: LoopTeam, mentor: string): LoopTeam {
  const others = team.mentors.filter((name) => name !== mentor);
  return others.length > 0 ? { ...team, mentors: others } : team;
}

/** Teams whose place no adult has checked yet, so they may not visit it. */
export const placesToCheck = (teams: readonly LoopTeam[]) => teams.filter((team): team is LoopTeam & { place: Place } => team.place?.checked === false);

/** The adult who checks places says this team may go. */
export function checkPlace(team: LoopTeam): LoopTeam {
  return team.place ? { ...team, place: { ...team.place, checked: true } } : team;
}
