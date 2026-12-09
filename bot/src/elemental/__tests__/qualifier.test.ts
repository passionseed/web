/**
 * @jest-environment node
 */
import { ButtonStyle, ComponentType } from "discord.js";

import { QUAL } from "../copy/qualifier";
import {
  ACTIONS,
  clock,
  freeSlots,
  isOver,
  normalizeBoard,
  pingsOf,
  postPayload,
  remindersDue,
  roomIds,
  sendReminders,
  thaiDay,
  type Board,
  type ReminderPorts,
} from "../features/qualifier";
import { cid } from "../ids";

// Made-up ids only. 19:00 Bangkok on Tue 8 Dec 2026 is 12:00 UTC.
const AT = (hhmm: string) => `2026-12-08T${String(Number(hhmm.slice(0, 2)) - 7).padStart(2, "0")}:${hhmm.slice(3)}:00+00:00`;
const T = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const S = (n: number) => `10000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const CH = (n: number) => `7000000000000000${String(n).padStart(2, "0")}`;
const MSG = (n: number) => `7100000000000000${String(n).padStart(2, "0")}`;
const U = (n: number) => `9000000000000000${String(n).padStart(2, "0")}`;

function board(): Board {
  return normalizeBoard({
    slots: [
      { slot_id: S(1), room: 1, starts_at: AT("19:00"), is_break: false, team_id: T(1), reminded_at: null, project_name: "A", plot: 1, channel_id: CH(1) },
      { slot_id: S(2), room: 2, starts_at: AT("19:00"), is_break: false, team_id: null, reminded_at: null },
      { slot_id: S(3), room: 1, starts_at: AT("19:05"), is_break: true, team_id: null, reminded_at: null },
      { slot_id: S(4), room: 1, starts_at: AT("19:10"), is_break: false, team_id: null, reminded_at: null },
      { slot_id: S(5), room: 2, starts_at: AT("19:10"), is_break: false, team_id: T(2), reminded_at: null, project_name: "B", plot: 2, channel_id: CH(2) },
      { slot_id: "not-a-uuid", room: 1, starts_at: AT("19:15") },
    ],
    teams: [
      { team_id: T(1), project_name: "A", plot: 1, channel_id: CH(1), optout_at: null, post_channel_id: CH(1), post_message_id: MSG(1) },
      { team_id: T(2), project_name: "B", plot: 2, channel_id: CH(2), optout_at: null, post_channel_id: null, post_message_id: null },
      { team_id: T(3), project_name: "C", plot: 3, channel_id: CH(3), optout_at: "2026-12-08T08:00:00Z", post_channel_id: CH(3), post_message_id: MSG(3) },
    ],
  });
}

describe("qualifier slots (Big, 2026-12-08)", () => {
  test("times and dates are Bangkok wall clock", () => {
    expect(clock(AT("19:05"))).toBe("19:05");
    expect(clock("2026-12-08T13:45:00Z")).toBe("20:45");
    expect(thaiDay(AT("19:00"))).toBe("อ. 8 ธ.ค.");
  });

  test("a malformed row is left out", () => {
    expect(board().slots).toHaveLength(5);
  });

  test("free slots: no team, no break, more than a minute away, earliest first", () => {
    const b = board();
    expect(freeSlots(b, Date.parse(AT("18:00"))).map((x) => x.slot_id)).toEqual([S(2), S(4)]);
    // 19:00 has started: only 19:10 is left.
    expect(freeSlots(b, Date.parse(AT("19:00"))).map((x) => x.slot_id)).toEqual([S(4)]);
    expect(freeSlots(b, Date.parse(AT("19:09")) + 30_000).map((x) => x.slot_id)).toEqual([]);
  });

  test("over an hour after the last slot starts", () => {
    expect(isOver(board(), Date.parse(AT("20:10")))).toBe(false);
    expect(isOver(board(), Date.parse(AT("20:11")))).toBe(true);
    expect(isOver(normalizeBoard({ slots: [], teams: [] }), Date.now())).toBe(false);
  });

  test("the post: the team's time and waiting room, and both buttons", () => {
    const waiting = new Map([[1, CH(91)]]);
    const p = postPayload(board(), T(1), waiting);
    expect(p.content).toContain("19:00");
    expect(p.content).toContain(`<#${CH(91)}>`);
    expect(p.content).toContain("อ. 8 ธ.ค.");
    const buttons = (p.components[0] as { components: { custom_id: string; style: number; type: number }[] }).components;
    expect(buttons.map((x) => x.custom_id)).toEqual([cid(ACTIONS.move), cid(ACTIONS.out)]);
    expect(buttons.every((x) => x.type === ComponentType.Button)).toBe(true);
    expect(buttons[0].style).toBe(ButtonStyle.Primary);
    // No waiting room found: its name instead of a link.
    expect(postPayload(board(), T(2), new Map()).content).toContain("⏳ Waiting 2");
  });

  test("not going onsite: no time, only Change time to undo it", () => {
    const p = postPayload(board(), T(3), new Map());
    expect(p.content).toBe(QUAL.postOptedOut);
    const buttons = (p.components[0] as { components: { custom_id: string }[] }).components;
    expect(buttons.map((x) => x.custom_id)).toEqual([cid(ACTIONS.move)]);
  });

  test("reminders: within 5 minutes, posted teams only, never twice", () => {
    const b = board();
    // 18:54: nothing yet.
    expect(remindersDue(b, Date.parse(AT("18:54")))).toEqual([]);
    // 18:56: team A (posted). 19:10 is too far.
    expect(remindersDue(b, Date.parse(AT("18:56"))).map((d) => d.slot.slot_id)).toEqual([S(1)]);
    // 19:06: team B is within 5 minutes but its post was never sent: no reminder.
    expect(remindersDue(b, Date.parse(AT("19:06"))).map((d) => d.slot.slot_id)).toEqual([]);
    // Already reminded, or more than 2 minutes late: nothing.
    b.slots[0].reminded_at = AT("18:55");
    expect(remindersDue(b, Date.parse(AT("18:56")))).toEqual([]);
    b.slots[0].reminded_at = null;
    expect(remindersDue(b, Date.parse(AT("19:03")))).toEqual([]);
  });

  test("pings: real ids only, once each", () => {
    expect(pingsOf([U(1), U(1), "x", U(2)])).toEqual([U(1), U(2)]);
    expect(pingsOf(null)).toEqual([]);
  });

  test("judge and waiting rooms are found by name", () => {
    const ids = roomIds(
      [
        { id: CH(91), name: "⏳ Waiting 1", parentId: null, kind: "voice" },
        { id: CH(92), name: "⏳ Waiting 2", parentId: null, kind: "text" },
        { id: CH(93), name: "⚖️ Judge 1", parentId: null, kind: "voice" },
      ],
      (n) => `⏳ Waiting ${n}`,
    );
    expect([...ids.entries()]).toEqual([[1, CH(91)]]);
  });

  test("sendReminders pings only the team's students, marks the slot, and never sends twice", async () => {
    const b = board();
    const sends: { guildId: string; channelId: string; content: string; users?: string[] }[] = [];
    const marks: string[][] = [];
    const ports: ReminderPorts = {
      board: async () => b,
      members: async () => [U(1), U(2)],
      waiting: async () => new Map([[1, CH(91)]]),
      send: async (guildId, channelId, body) => {
        sends.push({ guildId, channelId, content: body.content, users: body.allowedMentions.users });
      },
      mark: async (_g, ids) => {
        marks.push(ids);
        return ids.length;
      },
    };
    const sent = new Set<string>();
    const now = Date.parse(AT("18:56"));
    expect(await sendReminders(ports, ["800000000000000001"], sent, now)).toBe(1);
    expect(sends).toHaveLength(1);
    expect(sends[0].channelId).toBe(CH(1));
    expect(sends[0].users).toEqual([U(1), U(2)]);
    expect(sends[0].content).toContain(`<#${CH(91)}>`);
    expect(sends[0].content).toContain("19:00");
    expect(marks).toEqual([[S(1)]]);
    // The mark failed to land: the memory still stops a second send.
    expect(await sendReminders(ports, ["800000000000000001"], sent, now)).toBe(0);
    expect(sends).toHaveLength(1);
  });

  test("a failed board read never throws", async () => {
    const ports = { board: async () => Promise.reject(new Error("down")) } as unknown as ReminderPorts;
    await expect(sendReminders(ports, ["800000000000000001"], new Set())).resolves.toBe(0);
  });
});
