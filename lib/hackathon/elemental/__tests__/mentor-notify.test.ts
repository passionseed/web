/**
 * @jest-environment node
 */
import type { MentorProfile } from "@/types/mentor";

import { sendMentorNotifications, type NotifyDeps } from "../mentor-notify";

jest.mock("@/utils/supabase/admin", () => ({ createAdminClient: () => ({}) }));
jest.mock("@/lib/hackathon/calendar", () => ({ sendMentorBookingCalendarInvite: jest.fn() }));
jest.mock("@/lib/hackathon/line", () => ({ sendMentorBookingNotification: jest.fn(), sendMentorTalkReminder: jest.fn() }));
jest.mock("@/lib/hackathon/mentor-db", () => ({ findMentorById: jest.fn() }));

const B1 = "00000000-0000-4000-8000-0000000000c1";
const B2 = "00000000-0000-4000-8000-0000000000c2";
const MENTOR = { id: "00000000-0000-4000-8000-0000000000a1", email: "mentor@example.invalid", line_user_id: null } as MentorProfile;

const row = (booking_id: string) => ({
  booking_id,
  mentor_id: MENTOR.id,
  slot: "2026-12-07T07:00:00+00:00",
  status: "pending",
  room: null,
  team_slot: 7,
  element: "fire",
  project_name: "Canteen Map",
});

function deps(over: Partial<NotifyDeps> = {}): NotifyDeps & { marks: [string, string, boolean][] } {
  const marks: [string, string, boolean][] = [];
  return {
    marks,
    claim: jest.fn(async () => [row(B1), row(B2)]),
    mark: jest.fn(async (kind, id, sent) => {
      marks.push([kind, id, sent]);
    }),
    mentor: jest.fn(async () => MENTOR),
    invite: jest.fn(async () => true),
    line: jest.fn(async () => undefined),
    remind: jest.fn(async () => true),
    ...over,
  };
}

describe("mentor notifications", () => {
  test("invites go to the mentor with the team (plot, element, project), never a student, and are marked sent", async () => {
    const d = deps();
    const out = await sendMentorNotifications("mentor_invite", {}, d);
    expect(out).toEqual({ claimed: 2, sent: 2, failed: 0 });
    const [mentor, booking, team] = (d.invite as jest.Mock).mock.calls[0];
    expect(mentor).toBe(MENTOR);
    expect(booking).toEqual(expect.objectContaining({ id: B1, student_id: null, notes: null, slot_datetime: "2026-12-07T07:00:00.000Z" }));
    expect(team).toBe("ทีม 07 · ธาตุไฟ · Canteen Map");
    expect(d.marks).toEqual([
      ["mentor_invite", B1, true],
      ["mentor_invite", B2, true],
    ]);
  });

  test("an email the service refused is marked failed (retried by the next run); a broken LINE never blocks the invite", async () => {
    const d = deps({
      claim: jest.fn(async () => [row(B1)]),
      invite: jest.fn(async () => false),
      line: jest.fn(async () => {
        throw new Error("line down");
      }),
    });
    const log = jest.spyOn(console, "error").mockImplementation(() => undefined);
    expect(await sendMentorNotifications("mentor_invite", {}, d)).toEqual({ claimed: 1, sent: 0, failed: 1 });
    expect(d.invite).toHaveBeenCalled();
    expect(d.marks).toEqual([["mentor_invite", B1, false]]);
    log.mockRestore();
  });

  test("a web booking claims only its own invite", async () => {
    const d = deps({ claim: jest.fn(async () => []) });
    await sendMentorNotifications("mentor_invite", { bookingId: B1, limit: 1 }, d);
    expect(d.claim).toHaveBeenCalledWith("mentor_invite", 1, B1);
  });

  test("reminders go through LINE; a mentor without LINE is done (their calendar reminds them)", async () => {
    const d = deps({ claim: jest.fn(async () => [row(B1)]), remind: jest.fn(async () => false) });
    expect(await sendMentorNotifications("mentor_remind", {}, d)).toEqual({ claimed: 1, sent: 1, failed: 0 });
    expect(d.remind).toHaveBeenCalledWith(MENTOR, { slot_datetime: "2026-12-07T07:00:00.000Z", discord_room: null, team: "ทีม 07 · ธาตุไฟ · Canteen Map" });
    expect(d.invite).not.toHaveBeenCalled();
  });
});
