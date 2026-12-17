import { calendarEvent, connectedState, eventIdFor, fingerprint, pendingLine, planSync } from "../mentor-calendar-sync";
import type { MentorBooking } from "@/types/mentor";

const bkk = (day: string, time: string) => new Date(`2026-12-${day}T${time}:00+07:00`).toISOString();
const booking = (id: string, day: string, time: string, status: MentorBooking["status"], room: number | null = 3): MentorBooking => ({
  id,
  mentor_id: "m",
  student_id: null,
  slot_datetime: bkk(day, time),
  duration_minutes: 30,
  status,
  notes: "เรื่องที่ทีมเขียนมา",
  discord_room: room,
  created_at: bkk("05", "10:00"),
  cancellation_reason: null,
  group_name: "ทีม 28 · ธาตุดิน",
});

describe("mentor Google Calendar sync plan", () => {
  const now = new Date(bkk("07", "12:00"));

  it("adds accepted talks that are not saved, and leaves requests out", () => {
    const plan = planSync([booking("a", "08", "10:00", "confirmed"), booking("b", "08", "11:00", "pending")], {}, now);
    expect(plan.add.map((b) => b.id)).toEqual(["a"]);
    expect(plan.update).toEqual([]);
    expect(plan.remove).toEqual([]);
    expect(plan.saved).toEqual([]);
  });

  it("counts a talk as saved only while what was written still matches", () => {
    const talk = booking("a", "08", "10:00", "confirmed");
    expect(planSync([talk], { a: fingerprint(talk) }, now).saved).toEqual(["a"]);

    const moved = { ...talk, discord_room: 5 };
    const plan = planSync([moved], { a: fingerprint(talk) }, now);
    expect(plan.update.map((b) => b.id)).toEqual(["a"]);
    expect(plan.saved).toEqual([]);
  });

  it("removes a saved talk once it is cancelled or no longer the mentor's", () => {
    const cancelled = booking("a", "08", "10:00", "cancelled");
    const plan = planSync([cancelled], { a: "old", gone: "old" }, now);
    expect(plan.remove).toEqual(["a", "gone"]);
    expect(plan.add).toEqual([]);
  });

  it("leaves ended talks alone: kept if saved, never added late", () => {
    const saved = booking("a", "06", "10:00", "confirmed");
    const never = booking("b", "06", "11:00", "confirmed");
    const plan = planSync([saved, never], { a: "written before the room changed" }, now);
    expect(plan).toEqual({ add: [], update: [], remove: [], saved: ["a"] });
  });

  it("is settled after its own plan is applied", () => {
    const talks = [booking("a", "08", "10:00", "confirmed"), booking("b", "09", "09:00", "confirmed")];
    const synced = Object.fromEntries(planSync(talks, {}, now).add.map((b) => [b.id, fingerprint(b)]));
    const state = connectedState(planSync(talks, synced, now));
    expect(state).toMatchObject({ add: 0, update: 0, remove: 0, saved: ["a", "b"], unsaved: [] });
    expect(pendingLine(state)).toBeNull();
  });

  it("says what a sync would do in one line", () => {
    expect(pendingLine({ add: 2, update: 0, remove: 1 })).toBe("ยังไม่ได้บันทึก 2 นัด · ถูกยกเลิกแล้วต้องลบออก 1 นัด");
  });
});

describe("mentor Google Calendar event", () => {
  const talk = booking("0b9f6a52-1c3d-4e5f-8a7b-9c0d1e2f3a4b", "08", "10:00", "confirmed");

  it("uses an id Google accepts, the same every time", () => {
    const id = eventIdFor(talk.id);
    expect(id).toMatch(/^[a-v0-9]{5,1024}$/);
    expect(eventIdFor(talk.id.toUpperCase())).toBe(id);
  });

  it("carries the time, team and room, and never what the team wrote", () => {
    const event = calendarEvent(talk, "https://example.test/dashboard");
    expect(event.start.dateTime).toBe(bkk("08", "10:00"));
    expect(event.end.dateTime).toBe(bkk("08", "10:30"));
    expect(event.summary).toContain("ทีม 28");
    expect(event.location).toBe("Discord Room 3");
    expect(JSON.stringify(event)).not.toContain("เรื่องที่ทีมเขียนมา");
  });
});
