/**
 * The peer update round (20261130140000_shift_quest_update_round), shared by
 * the browser and the server. Pure and client-safe: the rules live in the
 * database (which night is open, who may book, totals only), this file only
 * checks the shapes it answers with and picks what the today sheet shows.
 *
 * - A student books a seat at tonight's round on the island, until the round
 *   time (19:10 Bangkok by default). After it, the open night is tomorrow.
 * - The Discord bot, as the seed, runs the round at the campfire voice room
 *   and marks who sat there. An attended round is an active day.
 * - What a student sees about others is a total ("จองแล้ว N คน"), never who.
 */

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^\d{2}:\d{2}$/;

/** Tonight's round as the database sees it now. */
export interface RoundTonight {
  day: string;
  booked: boolean;
  attended: boolean;
  /** Students who booked tonight: a total. */
  count: number;
  /** Unix seconds. */
  roundAt: number;
  endAt: number;
  /** open: before the round time (booking open); live: the round is on; over: after it. */
  phase: "open" | "live" | "over";
}

/** The next night a booking is for, when it is not tonight. */
export interface RoundNext {
  day: string;
  booked: boolean;
  count: number;
}

/** shift_quest_update_round, checked. */
export interface UpdateRoundState {
  /** The round time, 'HH:MM' Bangkok. */
  time: string;
  today: string;
  /** False for staff (they see totals) and for a student without consent on file when it is required. */
  canBook: boolean;
  tonight: RoundTonight | null;
  next: RoundNext | null;
}

const record = (raw: unknown): Record<string, unknown> | null =>
  raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : null;

const whole = (v: unknown): number | null => (typeof v === "number" && Number.isSafeInteger(v) && v >= 0 ? v : null);

function tonightFrom(raw: unknown): RoundTonight | null {
  const r = record(raw);
  if (!r || typeof r.day !== "string" || !DATE.test(r.day)) return null;
  const count = whole(r.count);
  const roundAt = whole(r.round_at);
  const endAt = whole(r.end_at);
  const phase = r.phase;
  if (count == null || !roundAt || !endAt || (phase !== "open" && phase !== "live" && phase !== "over")) return null;
  return { day: r.day, booked: r.booked === true, attended: r.attended === true, count, roundAt, endAt, phase };
}

function nextFrom(raw: unknown): RoundNext | null {
  const r = record(raw);
  if (!r || typeof r.day !== "string" || !DATE.test(r.day)) return null;
  const count = whole(r.count);
  if (count == null) return null;
  return { day: r.day, booked: r.booked === true, count };
}

/** The whole state, or null (no round tonight and none bookable, or not the function's shape). */
export function updateRoundFrom(raw: unknown): UpdateRoundState | null {
  const r = record(raw);
  if (!r || typeof r.time !== "string" || !TIME.test(r.time) || typeof r.today !== "string" || !DATE.test(r.today)) return null;
  const tonight = tonightFrom(r.tonight);
  const next = nextFrom(r.next);
  if (!tonight && !next) return null;
  return { time: r.time, today: r.today, canBook: r.can_book === true, tonight, next };
}

/**
 * What the today sheet leads with (card), for the open night:
 *  - book:   no seat yet (tonight before its time, else tomorrow);
 *  - booked: a seat at it.
 * And tonight's result once its round time has come (result):
 *  - live:   on now, with a seat: join the campfire; listen: on now, no seat: the room is open to listen;
 *  - joined: the student sat at the fire; away: they had a seat and the round is over (said neutrally).
 */
export type RoundCard =
  | { kind: "book"; day: string; tonight: boolean; count: number }
  | { kind: "booked"; day: string; tonight: boolean; count: number };

export type RoundResult = "live" | "listen" | "joined" | "away" | null;

export interface RoundView {
  /** Tonight's result once its round time has come: on now with a seat, joined, away, or nothing to say. */
  result: RoundResult;
  /** The night a student can book or holds a seat at; null when none is bookable (the season's last night is over). */
  card: RoundCard | null;
}

export function roundView(state: UpdateRoundState): RoundView {
  const t = state.tonight;
  let result: RoundResult = null;
  if (t && t.phase !== "open" && t.booked) {
    if (t.attended) result = "joined";
    else result = t.phase === "live" ? "live" : "away";
  } else if (t && t.phase === "live") {
    // No seat, but the room is the public campfire: anyone may come and listen.
    result = "listen";
  }
  let card: RoundCard | null = null;
  if (t && t.phase === "open") {
    card = { kind: t.booked ? "booked" : "book", day: t.day, tonight: true, count: t.count };
  } else if (state.next) {
    card = { kind: state.next.booked ? "booked" : "book", day: state.next.day, tonight: false, count: state.next.count };
  }
  return { result, card };
}

/** The day the next booking is for, or null: what bookRound sends (the database checks it again). */
export function openDayOf(state: UpdateRoundState): string | null {
  return roundView(state).card?.day ?? null;
}
