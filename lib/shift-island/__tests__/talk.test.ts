/** @jest-environment node */
import { TALK_ANSWERED_FRESH_SECONDS, talkFrom, talkScreen, type TalkState } from "../talk";

const ID = "11111111-2222-4333-8444-555555555555";
const ROOM = "300000000000000201";
const NOW = 1_796_150_000;

/** shift_quest_talk_state as the database answers it. */
function raw(latest: Record<string, unknown> | null, extra: Record<string, unknown> = {}) {
  return { open: true, from: "19:00", to: "22:00", later_today: false, wait_minutes: 15, latest, ...extra };
}

const join = (room: string) => `https://discord.com/channels/1/${room}`;

describe("talkFrom", () => {
  it("reads the hours and no request yet", () => {
    expect(talkFrom(raw(null))).toEqual({ open: true, from: "19:00", to: "22:00", laterToday: false, waitMinutes: 15, latest: null });
  });

  it("reads a waiting request, and never keeps a room id", () => {
    const state = talkFrom(raw({ id: ID, kind: "stuck", status: "waiting", asked_at: NOW, answered_at: null, room_channel_id: ROOM }), join);
    expect(state?.latest).toEqual({ id: ID, kind: "stuck", status: "waiting", askedAt: NOW, answeredAt: null, joinUrl: null });
    expect(JSON.stringify(state)).not.toContain(ROOM);
  });

  it("turns an answered request's room into its link (and nothing else into one)", () => {
    const state = talkFrom(raw({ id: ID, kind: "progress", status: "answered", asked_at: NOW, answered_at: NOW + 60, room_channel_id: ROOM }), join);
    expect(state?.latest).toMatchObject({ status: "answered", answeredAt: NOW + 60, joinUrl: join(ROOM) });
    expect(state?.latest).not.toHaveProperty("room_channel_id");
    // No guild known: no link, still answered.
    expect(talkFrom(raw({ id: ID, kind: "progress", status: "answered", asked_at: NOW, answered_at: NOW + 60, room_channel_id: ROOM }), () => null)?.latest?.joinUrl).toBeNull();
  });

  it("refuses shapes the database never answers", () => {
    expect(talkFrom(null)).toBeNull();
    expect(talkFrom([])).toBeNull();
    expect(talkFrom(raw(null, { from: "7pm" }))).toBeNull();
    expect(talkFrom(raw(null, { open: "yes" }))).toBeNull();
    expect(talkFrom(raw(null, { wait_minutes: 0 }))).toBeNull();
    expect(talkFrom(raw({ id: "x", kind: "stuck", status: "waiting", asked_at: NOW }))).toBeNull();
    expect(talkFrom(raw({ id: ID, kind: "chat", status: "waiting", asked_at: NOW }))).toBeNull();
    expect(talkFrom(raw({ id: ID, kind: "stuck", status: "lost", asked_at: NOW }))).toBeNull();
    expect(talkFrom(raw({ id: ID, kind: "stuck", status: "waiting", asked_at: -1 }))).toBeNull();
  });
});

describe("talkScreen", () => {
  const base = talkFrom(raw(null)) as TalkState;
  const latest = (status: "waiting" | "answered" | "missed", answeredAt: number | null = null) => ({
    id: ID,
    kind: "stuck" as const,
    status,
    askedAt: NOW,
    answeredAt,
    joinUrl: status === "answered" ? join(ROOM) : null,
  });

  it("asks inside the hours, and says when พี่ is around outside them", () => {
    expect(talkScreen(base, NOW)).toEqual({ kind: "ask" });
    expect(talkScreen({ ...base, open: false, laterToday: true }, NOW)).toEqual({ kind: "closed", from: "19:00", to: "22:00", laterToday: true });
  });

  it("waits for the wait, then reads missed on a page left open", () => {
    const state = { ...base, latest: latest("waiting") };
    expect(talkScreen(state, NOW + 14 * 60).kind).toBe("waiting");
    expect(talkScreen(state, NOW + 15 * 60)).toEqual({ kind: "missed", latest: { ...latest("waiting"), status: "missed" }, again: true });
  });

  it("leads with an answer for an hour, then lets the student ask again", () => {
    const state = { ...base, latest: latest("answered", NOW + 300) };
    expect(talkScreen(state, NOW + 600)).toEqual({ kind: "answered", latest: latest("answered", NOW + 300), again: true });
    expect(talkScreen(state, NOW + 300 + TALK_ANSWERED_FRESH_SECONDS)).toEqual({ kind: "ask" });
    expect(talkScreen({ ...state, open: false }, NOW + 300 + TALK_ANSWERED_FRESH_SECONDS).kind).toBe("closed");
  });

  it("keeps the neutral note for a missed request; a fresh ask only inside the hours", () => {
    expect(talkScreen({ ...base, latest: latest("missed") }, NOW)).toMatchObject({ kind: "missed", again: true });
    expect(talkScreen({ ...base, open: false, latest: latest("missed") }, NOW)).toMatchObject({ kind: "missed", again: false });
  });
});
