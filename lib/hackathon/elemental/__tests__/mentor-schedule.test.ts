import { buildMentorSchedule, googleCalendarUrl } from "../mentor-schedule";
import type { MentorBooking } from "@/types/mentor";

const bkk = (day: string, time: string) => new Date(`2026-12-${day}T${time}:00+07:00`).toISOString();
const booking = (id: string, day: string, time: string, status: MentorBooking["status"]): MentorBooking => ({
  id,
  mentor_id: "m",
  student_id: null,
  slot_datetime: bkk(day, time),
  duration_minutes: 30,
  status,
  notes: null,
  discord_room: status === "confirmed" ? 3 : null,
  created_at: bkk("05", "10:00"),
  cancellation_reason: null,
  group_name: "ทีม 28 · ธาตุดิน · Canteen Map",
});
// Monday (0) 09:00 to 11:00, Sunday (6) 20:00 to 21:00, Thursday (3) never a mentor day.
const OPEN = [
  ...[540, 570, 600, 630].map((m) => ({ day_of_week: 0, hour: Math.floor(m / 60), minute: m % 60 })),
  { day_of_week: 6, hour: 20, minute: 0 },
  { day_of_week: 6, hour: 20, minute: 30 },
  { day_of_week: 3, hour: 9, minute: 0 },
];

describe("mentor dashboard schedule", () => {
  const now = new Date(bkk("06", "20:10"));
  const all = [
    booking("late", "07", "10:00", "pending"),
    booking("early", "07", "09:30", "confirmed"),
    booking("gone", "07", "09:00", "cancelled"),
    booking("done", "06", "18:00", "confirmed"),
  ];
  const s = buildMentorSchedule(all, OPEN, now);

  test("days in order, each day's talks by time, requests counted", () => {
    expect(s.days.map((d) => d.date)).toEqual(["2026-12-06", "2026-12-07", "2026-12-08", "2026-12-09"]);
    expect(s.days[1].bookings.map((b) => b.id)).toEqual(["early", "late"]);
    expect(s.waiting).toBe(1);
  });

  test("free time leaves out booked and started slots, and joins what touches", () => {
    expect(s.days[0].free).toEqual(["20:30-21:00"]);
    // 09:00 was cancelled so it is free again; 09:30 and 10:00 are held.
    expect(s.days[1].free).toEqual(["09:00-09:30", "10:30-11:00"]);
    expect(s.days[2].free).toEqual([]);
  });

  test("ended and cancelled talks go to the past list, newest first", () => {
    expect(s.past.map((b) => b.id)).toEqual(["gone", "done"]);
  });

  test("after the last day nothing is listed", () => {
    expect(buildMentorSchedule([], OPEN, new Date(bkk("10", "08:00"))).days).toEqual([]);
  });

  test("the Google Calendar link has the time, team and room, never the team's note", () => {
    const url = new URL(googleCalendarUrl({ ...all[1], notes: "ความลับของทีม" } as MentorBooking, "https://example.org/d"));
    expect(url.origin + url.pathname).toBe("https://calendar.google.com/calendar/render");
    expect(url.searchParams.get("dates")).toBe("20261207T023000Z/20261207T030000Z");
    expect(url.searchParams.get("location")).toBe("Discord Room 3");
    expect(url.searchParams.get("text")).toContain("ทีม 28");
    expect(url.toString()).not.toContain(encodeURIComponent("ความลับ"));
  });
});
