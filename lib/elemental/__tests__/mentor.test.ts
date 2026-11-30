/**
 * @jest-environment node
 */
import { MENTOR_DATES } from "@/lib/hackathon/elemental/owner-mentor";

import {
  MENTOR_DAYS,
  mentorDayLabel,
  mentorDayOf,
  mentorRates,
  mentorTimeLabel,
  nudgeDay,
  parseMentorDoor,
  parseMentorTotals,
  parseSlotKey,
  slotKey,
} from "../core/mentor";

const TEAM = "00000000-0000-4000-8000-00000000f001";
const M1 = "00000000-0000-4000-8000-0000000000a1";
const M2 = "00000000-0000-4000-8000-0000000000b1";

describe("mentor core", () => {
  test("the mentor days match the owner page's grid (and the SQL's elemental__mentor_days)", () => {
    expect([...MENTOR_DAYS]).toEqual([...MENTOR_DATES]);
  });

  test("Bangkok labels, the same on any server", () => {
    expect(mentorTimeLabel("2026-12-07T07:30:00.000Z")).toBe("จ. 7 ธ.ค. 14:30");
    expect(mentorTimeLabel("2026-12-05T17:00:00Z")).toBe("อา. 6 ธ.ค. 00:00");
    expect(mentorDayLabel("2026-12-09")).toBe("พ. 9 ธ.ค.");
    expect(mentorDayOf("2026-12-05T17:00:00Z")).toBe("2026-12-06");
  });

  test("the door: checked, camelCased, unknown mentors' slots and bad rows dropped", () => {
    const d = parseMentorDoor({
      team: { team_id: TEAM, slot: 7, element: "fire", project_name: "Canteen Map" },
      confirmed: "1",
      pending: 1,
      open_limit: 2,
      can_book: true,
      bookings: [
        { booking_id: M1, mentor_id: M1, mentor_name: "A", slot: "2026-12-07T07:00:00+00:00", status: "pending", room: null },
        { booking_id: "x", mentor_id: M1, slot: "2026-12-07T07:00:00Z", status: "pending" },
        { booking_id: M2, mentor_id: M1, slot: "2026-12-07T07:00:00Z", status: "cancelled" },
      ],
      mentors: [{ mentor_id: M1, name: "A", title: "T", org: "O", element: "fire", owner: true }],
      slots: [
        { mentor_id: M1, slot: "2026-12-07T07:30:00+00:00", owner: true },
        { mentor_id: M2, slot: "2026-12-07T08:00:00Z", owner: false },
        { mentor_id: M1, slot: "nope", owner: true },
      ],
    });
    expect(d).not.toBeNull();
    expect(d!.confirmed).toBe(1);
    expect(d!.bookings).toEqual([{ bookingId: M1, mentorId: M1, mentorName: "A", slot: "2026-12-07T07:00:00.000Z", status: "pending", room: null }]);
    expect(d!.slots).toEqual([{ mentorId: M1, slot: "2026-12-07T07:30:00.000Z", owner: true }]);
    expect(d!.team).toEqual({ teamId: TEAM, slot: 7, element: "fire", projectName: "Canteen Map" });
    expect(parseMentorDoor({ state: "no_team" })).toBeNull();
  });

  test("slot keys round-trip and refuse anything else", () => {
    const key = slotKey(M1, "2026-12-07T07:30:00.000Z");
    expect(parseSlotKey(key)).toEqual({ mentorId: M1, slot: "2026-12-07T07:30:00.000Z" });
    expect(parseSlotKey(`${M1}|2026-12-07T14:30:00+07:00`)).toEqual({ mentorId: M1, slot: "2026-12-07T07:30:00.000Z" });
    for (const bad of ["", "x|y", `${M1}`, `${M1}|nope`, `${M1}|2026-12-07T07:30:00Z|extra`, 42, null, "a".repeat(101)]) {
      expect(parseSlotKey(bad)).toBeNull();
    }
  });

  test("the nudge window: 7 and 8 Dec, 18:00 to 21:00 Bangkok", () => {
    expect(nudgeDay(Date.parse("2026-12-07T18:00:00+07:00"))).toBe("2026-12-07");
    expect(nudgeDay(new Date("2026-12-08T20:59:00+07:00"))).toBe("2026-12-08");
    expect(nudgeDay(Date.parse("2026-12-07T17:59:00+07:00"))).toBeNull();
    expect(nudgeDay(Date.parse("2026-12-07T21:00:00+07:00"))).toBeNull();
    expect(nudgeDay(Date.parse("2026-12-06T18:30:00+07:00"))).toBeNull();
    expect(nudgeDay(Date.parse("2026-12-09T18:30:00+07:00"))).toBeNull();
  });

  test("staff rates: talks per team, share at the goal, cancel rate; zero-safe", () => {
    const t = parseMentorTotals({ teams: 10, confirmed: 16, pending: 4, cancelled: 5, zero: 2, one: 3, two_plus: 5, mentors: 6, open_slots: 40 })!;
    expect(mentorRates(t)).toEqual({ perTeam: "1.6", sharePct: 50, cancelPct: 20 });
    expect(mentorRates(parseMentorTotals({ teams: 0 })!)).toEqual({ perTeam: "0.0", sharePct: 0, cancelPct: 0 });
    expect(parseMentorTotals(null)).toBeNull();
  });
});
