/**
 * "คุยกับพี่" (20261201220000_shift_quest_talk, Linear HAC-104), shared by the
 * browser and the server. Pure and client-safe: the rules live in the
 * database (the switch, the hours, one waiting request at a time, the
 * 15-minute wait, the first "ไปเลย"), this file only checks the shape of
 * shift_quest_talk_state and picks what the sheet shows.
 *
 * - A student taps คุยกับพี่ on the island and picks อัปเดตความคืบหน้า
 *   (progress) or ติด อยากคุย (stuck), with an optional line.
 * - The mentors get a ping in the staff channel; the first who taps ไปเลย
 *   goes to a public work room (or the campfire's voice room), and the bot
 *   posts the room in the community help channel. Group voice only.
 * - Nobody within 15 minutes: the request stays in the mentors' help queue,
 *   and the sheet says so in neutral words.
 */

/** What the student asks for (shift_quest_talk_requests.kind). */
export type TalkKind = "progress" | "stuck";

export const TALK_KINDS: readonly TalkKind[] = ["progress", "stuck"];

/** The longest optional line the sheet takes; the summary adds the web's tag in front (the database caps it at 1000). */
export const TALK_LINE_MAX = 280;

/** A request answered longer ago than this no longer leads the sheet (the student may ask again). */
export const TALK_ANSWERED_FRESH_SECONDS = 60 * 60;

/** The caller's newest request of this Bangkok day, as the database reads it. */
export interface TalkLatest {
  id: string;
  kind: TalkKind;
  /** waiting: no mentor yet; answered: a mentor tapped ไปเลย; missed: nobody within the wait (still in the queue). */
  status: "waiting" | "answered" | "missed";
  /** Unix seconds. */
  askedAt: number;
  answeredAt: number | null;
  /** The Discord room's join link once answered (built on the server from the room's id), else null. */
  joinUrl: string | null;
}

/** shift_quest_talk_state, checked. */
export interface TalkState {
  /** The switch is on and the Bangkok time is inside the hours. */
  open: boolean;
  /** 'HH:MM', Bangkok. */
  from: string;
  to: string;
  /** Before today's hours start (else after them, or inside). */
  laterToday: boolean;
  waitMinutes: number;
  latest: TalkLatest | null;
}

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const record = (raw: unknown): Record<string, unknown> | null =>
  raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : null;

const whole = (v: unknown): number | null => (typeof v === "number" && Number.isSafeInteger(v) && v >= 0 ? v : null);

export function isTalkKind(value: unknown): value is TalkKind {
  return value === "progress" || value === "stuck";
}

function latestFrom(raw: unknown, joinUrl: (roomId: string) => string | null): TalkLatest | null | undefined {
  if (raw == null) return null;
  const r = record(raw);
  if (!r || typeof r.id !== "string" || !UUID.test(r.id) || !isTalkKind(r.kind)) return undefined;
  const status = r.status;
  if (status !== "waiting" && status !== "answered" && status !== "missed") return undefined;
  const askedAt = whole(r.asked_at);
  if (!askedAt) return undefined;
  const answeredAt = r.answered_at == null ? null : whole(r.answered_at);
  const room = status === "answered" && typeof r.room_channel_id === "string" ? r.room_channel_id : null;
  return {
    id: r.id,
    kind: r.kind,
    status,
    askedAt,
    answeredAt,
    joinUrl: room ? joinUrl(room) || null : null,
  };
}

/**
 * The whole state, or null (the database said null: the switch is off or the
 * caller is staff; or not the function's shape). `joinUrl` turns an answered
 * request's room id into its Discord link (the server knows the guild); the
 * id itself is not kept.
 */
export function talkFrom(raw: unknown, joinUrl: (roomId: string) => string | null = () => null): TalkState | null {
  const r = record(raw);
  if (!r || typeof r.open !== "boolean" || typeof r.from !== "string" || !TIME.test(r.from) || typeof r.to !== "string" || !TIME.test(r.to)) {
    return null;
  }
  const waitMinutes = whole(r.wait_minutes);
  const latest = latestFrom(r.latest, joinUrl);
  if (!waitMinutes || latest === undefined) return null;
  return { open: r.open, from: r.from, to: r.to, laterToday: r.later_today === true, waitMinutes, latest };
}

/**
 * What the sheet leads with at `now` (unix seconds):
 *  - waiting:  asked, no mentor yet (until the wait runs out on a page left open);
 *  - answered: a mentor went, within the last hour: the room's link;
 *  - missed:   nobody within the wait; the request is in the mentors' queue (said neutrally);
 *  - ask:      inside the hours: pick progress or stuck;
 *  - closed:   outside the hours: when พี่ is around, and the usual help form.
 * `again` is true when a fresh ask is possible under the lead (inside the hours, nothing waiting).
 */
export type TalkScreen =
  | { kind: "waiting"; latest: TalkLatest }
  | { kind: "answered"; latest: TalkLatest; again: boolean }
  | { kind: "missed"; latest: TalkLatest; again: boolean }
  | { kind: "ask" }
  | { kind: "closed"; from: string; to: string; laterToday: boolean };

export function talkScreen(state: TalkState, now: number): TalkScreen {
  const latest = state.latest;
  if (latest?.status === "waiting") {
    // A page left open: the database reads it as missed once the wait is over; the sheet does the same.
    if (latest.askedAt + state.waitMinutes * 60 > now) return { kind: "waiting", latest };
    return { kind: "missed", latest: { ...latest, status: "missed" }, again: state.open };
  }
  if (latest?.status === "answered" && latest.answeredAt != null && latest.answeredAt + TALK_ANSWERED_FRESH_SECONDS > now) {
    return { kind: "answered", latest, again: state.open };
  }
  if (latest?.status === "missed") return { kind: "missed", latest, again: state.open };
  if (state.open) return { kind: "ask" };
  return { kind: "closed", from: state.from, to: state.to, laterToday: state.laterToday };
}
