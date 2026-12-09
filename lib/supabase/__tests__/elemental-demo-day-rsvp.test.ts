/**
 * @jest-environment node
 */
jest.mock("server-only", () => ({}));
jest.mock("@/utils/supabase/admin", () => ({ createAdminClient: jest.fn() }));

import type { User } from "@supabase/supabase-js";

import { createAdminClient } from "@/utils/supabase/admin";
import { demoDayParentToken } from "@/lib/hackathon/elemental/demo-day-parent-link";
import type { Stroke } from "@/lib/hackathon/elemental/demo-day-rsvp";

import { fakeSupabase, type Tables } from "../test-utils/fake-supabase";
import { createTester, findTestStudent, revokeTester } from "../elemental-demo-day-testers";
import {
  findByParentToken,
  findInvitedStudent,
  inviteTeam,
  lettersCsv,
  listAnswersForAdmin,
  loadMyGuests,
  loadRsvp,
  revokeInvite,
  saveAttendance,
  saveParentSignature,
  saveRsvpDetails,
} from "../elemental-demo-day-rsvp";

process.env.SUPABASE_SERVICE_ROLE_KEY = "test-key";
const ED = "elemental-2026";

function world(): Tables {
  return {
    hackathon_event_registrations: [
      { id: "reg-a", event_slug: ED, status: "paid", user_id: "user-a", team_id: "web-1", created_at: "2026-12-01" },
      { id: "reg-b", event_slug: ED, status: "paid", user_id: "user-b", team_id: "web-1", created_at: "2026-12-01" },
      { id: "reg-c", event_slug: ED, status: "paid", user_id: "user-c", team_id: "web-2", created_at: "2026-12-01" },
    ],
    hackathon_event_registration_members: [
      { id: "mem-a", registration_id: "reg-a", position: 1, full_name: "เด็กเอ", nickname: "เอ" },
      { id: "mem-b", registration_id: "reg-b", position: 1, full_name: "เด็กบี", nickname: "บี" },
      { id: "mem-c", registration_id: "reg-c", position: 1, full_name: "เด็กซี", nickname: null },
    ],
    elemental_teams: [
      { id: "team-1", edition: ED, element: "fire", slot: 88, project_name: "เมนิเฟส", hackathon_team_id: "web-1" },
      { id: "team-2", edition: ED, element: "water", slot: 16, project_name: "มานอนอ้วน", hackathon_team_id: "web-2" },
    ],
    elemental_members: [
      { id: "em-a", edition: ED, registration_member_id: "mem-a", team_id: "team-1" },
      { id: "em-b", edition: ED, registration_member_id: "mem-b", team_id: "team-1" },
      { id: "em-c", edition: ED, registration_member_id: "mem-c", team_id: "team-2" },
    ],
    elemental_demo_day_invites: [{ id: "inv-1", edition: ED, team_id: "team-1", revoked_at: null }],
    elemental_demo_day_rsvps: [],
    elemental_demo_day_guests: [],
  };
}

const user = (id: string) => ({ id, identities: [], user_metadata: {}, app_metadata: {} }) as unknown as User;
const sig: Stroke[] = [
  Array.from({ length: 40 }, (_, i) => ({ x: 50 + i * 5, y: 80 + (i % 7), t: i * 10 })),
  Array.from({ length: 40 }, (_, i) => ({ x: 50 + i * 5, y: 130 + (i % 5), t: 400 + i * 10 })),
];
const signInput = { parentName: "สมศรี", relationship: "แม่", parentPhone: "081-234-5678", photoOk: true, strokes: sig, mode: "in_person" as const, ip: "1.2.3.4", userAgent: "jest" };

function setup(t: Tables = world()) {
  const fake = fakeSupabase(t);
  (createAdminClient as jest.Mock).mockReturnValue(fake.client);
  return fake;
}

describe("findInvitedStudent", () => {
  it("finds a student on an invited team", async () => {
    setup();
    const s = await findInvitedStudent(user("user-a"));
    expect(s).toMatchObject({ memberId: "mem-a", teamId: "team-1", teamName: "เมนิเฟส", plot: "fire-88" });
  });

  it("returns null for a student whose team isn't invited", async () => {
    setup();
    expect(await findInvitedStudent(user("user-c"))).toBeNull();
  });

  it("returns null once the team's invite is revoked (Review Focus 4)", async () => {
    const t = world();
    (t.elemental_demo_day_invites[0] as { revoked_at: string | null }).revoked_at = "2026-12-10T01:00:00Z";
    setup(t);
    expect(await findInvitedStudent(user("user-a"))).toBeNull();
  });

  it("uses the island team, not the sign-up's web team, when they differ", async () => {
    const t = world();
    // Student C signed up on web team 1 but moved to island team 2 (not invited).
    (t.hackathon_event_registrations[2] as { team_id: string }).team_id = "web-1";
    setup(t);
    expect(await findInvitedStudent(user("user-c"))).toBeNull();
  });
});

describe("answers", () => {
  it("saves attendance, then refuses details while not coming", async () => {
    setup();
    const s = (await findInvitedStudent(user("user-a")))!;
    await saveAttendance(s, false, new Date("2026-12-09T12:00:00Z"));
    expect(await saveRsvpDetails(s, { letterWanted: false, guests: [] })).toEqual({ state: "not_attending" });
    await saveAttendance(s, true, new Date("2026-12-09T12:00:00Z"));
    expect((await loadRsvp("mem-a"))?.attending).toBe(true);
  });

  it("marks an answer after the deadline late", async () => {
    setup();
    const s = (await findInvitedStudent(user("user-a")))!;
    await saveAttendance(s, true, new Date("2026-12-10T14:30:00Z"));
    expect((await loadRsvp("mem-a"))?.late).toBe(true);
  });

  it("keeps one guest row when two students invite the same teacher (Review Focus 3)", async () => {
    const fake = setup();
    const a = (await findInvitedStudent(user("user-a")))!;
    const b = (await findInvitedStudent(user("user-b")))!;
    await saveAttendance(a, true);
    await saveAttendance(b, true);
    const teacher = { name: "ครูเอ", contact: "081-234-5678", relationship: "teacher" as const };
    expect(await saveRsvpDetails(a, { letterWanted: false, guests: [teacher] })).toEqual({ state: "saved", guestsSaved: 1, guestsAlreadyListed: 0 });
    expect(await saveRsvpDetails(b, { letterWanted: false, guests: [teacher] })).toEqual({ state: "saved", guestsSaved: 0, guestsAlreadyListed: 1 });
    expect(fake.tables.elemental_demo_day_guests).toHaveLength(1);
    expect(fake.tables.elemental_demo_day_guests[0]).toMatchObject({ phone: "0812345678", guest_type: "school", invited_by_member_id: "mem-a" });
  });

  it("loads the student's own guests back into the form, and nobody else's", async () => {
    setup();
    const a = (await findInvitedStudent(user("user-a")))!;
    const b = (await findInvitedStudent(user("user-b")))!;
    await saveAttendance(a, true);
    await saveAttendance(b, true);
    await saveRsvpDetails(a, { letterWanted: false, guests: [{ name: "พี่ชาย", contact: "bro@example.com", relationship: "other", relationshipOther: "พี่ชาย" }] });
    await saveRsvpDetails(b, { letterWanted: false, guests: [{ name: "ครูบี", contact: "0899999999", relationship: "teacher" }] });
    expect(await loadMyGuests("mem-a")).toEqual([{ name: "พี่ชาย", contact: "bro@example.com", relationship: "other", relationshipOther: "พี่ชาย" }]);
  });

  it("replaces the student's own guests when they edit the list", async () => {
    const fake = setup();
    const a = (await findInvitedStudent(user("user-a")))!;
    await saveAttendance(a, true);
    await saveRsvpDetails(a, { letterWanted: false, guests: [{ name: "แม่", contact: "mom@example.com", relationship: "parent" }] });
    await saveRsvpDetails(a, { letterWanted: true, letterSchool: "รร.ตัวอย่าง", letterFullNameTh: "ด.ญ.เอ ทดสอบ", guests: [] });
    expect(fake.tables.elemental_demo_day_guests).toHaveLength(0);
    expect(await loadRsvp("mem-a")).toMatchObject({ letter_wanted: true, letter_school: "รร.ตัวอย่าง" });
  });
});

describe("saveParentSignature", () => {
  it("stores the drawn strokes and a server-rendered PNG", async () => {
    const fake = setup();
    const a = (await findInvitedStudent(user("user-a")))!;
    await saveAttendance(a, true);
    expect(await saveParentSignature("mem-a", signInput)).toBe("ok");
    const row = await loadRsvp("mem-a");
    expect(row).toMatchObject({ parent_name: "สมศรี", parent_relationship: "แม่", parent_phone: "0812345678", parent_photo_ok: true, parent_sign_mode: "in_person" });
    expect(row?.parent_signed_at).toBeTruthy();
    expect(row?.parent_signature_strokes).toEqual(sig);
    const file = fake.uploads.get(`hackathon-demo-day-signatures/${row?.parent_signature_path}`);
    expect(file?.contentType).toBe("image/png");
    expect(file?.bytes.subarray(1, 4).toString()).toBe("PNG");
  });

  it("refuses a signature that isn't drawn", async () => {
    setup();
    const a = (await findInvitedStudent(user("user-a")))!;
    await saveAttendance(a, true);
    expect(await saveParentSignature("mem-a", { ...signInput, strokes: "data:image/png;base64,AAAA" })).toBe("not_drawn");
  });

  it("refuses once the student says they're not coming (Review Focus 1)", async () => {
    setup();
    const a = (await findInvitedStudent(user("user-a")))!;
    await saveAttendance(a, true);
    await saveAttendance(a, false);
    expect(await saveParentSignature("mem-a", signInput)).toBe("not_attending");
  });

  it("refuses for a team whose invite was revoked", async () => {
    const t = world();
    setup(t);
    const a = (await findInvitedStudent(user("user-a")))!;
    await saveAttendance(a, true);
    (t.elemental_demo_day_invites[0] as { revoked_at: string | null }).revoked_at = "2026-12-10T01:00:00Z";
    expect(await saveParentSignature("mem-a", signInput)).toBe("not_invited");
  });
});

describe("findByParentToken", () => {
  it("finds the student behind a parent's link, and nobody for a made-up one", async () => {
    setup();
    const found = await findByParentToken(demoDayParentToken("mem-b"));
    expect(found?.student.memberId).toBe("mem-b");
    expect(await findByParentToken("x".repeat(43))).toBeNull();
  });

  it("is not the hackathon parent-consent token", async () => {
    expect(demoDayParentToken("mem-a")).not.toBe(demoDayParentToken("mem-b"));
  });
});

describe("admin", () => {
  it("invites and revokes a team", async () => {
    const fake = setup();
    await inviteTeam("team-2", "admin-1");
    expect(await findInvitedStudent(user("user-c"))).not.toBeNull();
    await revokeInvite("team-2");
    expect(await findInvitedStudent(user("user-c"))).toBeNull();
    expect(fake.tables.elemental_demo_day_invites.filter((r) => r.team_id === "team-2")).toHaveLength(1);
  });

  it("lists every invited student with their state", async () => {
    setup();
    const a = (await findInvitedStudent(user("user-a")))!;
    await saveAttendance(a, true);
    const list = await listAnswersForAdmin();
    expect(list.teams).toHaveLength(1);
    expect(list.teams[0].students.map((s) => [s.memberId, s.state])).toEqual([
      ["mem-a", "waiting_parent"],
      ["mem-b", "none"],
    ]);
    expect(list.totals).toMatchObject({ invitedStudents: 2, coming: 1, notComing: 0, noAnswer: 1, waitingParent: 1 });
  });

  it("exports the letter requests as a formula-safe CSV with a byte-order mark", async () => {
    setup();
    const a = (await findInvitedStudent(user("user-a")))!;
    await saveAttendance(a, true);
    await saveRsvpDetails(a, { letterWanted: true, letterSchool: "=HYPERLINK(1)", letterFullNameTh: "ด.ญ.เอ ทดสอบ", guests: [] });
    const csv = await lettersCsv();
    expect(csv.startsWith("﻿school,full_name_th,team,plot\n")).toBe(true);
    expect(csv).toContain("'=HYPERLINK(1)");
    expect(csv).toContain("fire-88");
  });
});

describe("final review fixes", () => {
  it("keeps a teacher two students both invited on both lists, and on the guest list until neither lists them (Important 1)", async () => {
    const fake = setup();
    const a = (await findInvitedStudent(user("user-a")))!;
    const b = (await findInvitedStudent(user("user-b")))!;
    await saveAttendance(a, true);
    await saveAttendance(b, true);
    const teacher = { name: "ครูเอ", contact: "0812345678", relationship: "teacher" as const };
    await saveRsvpDetails(a, { letterWanted: false, guests: [teacher] });
    await saveRsvpDetails(b, { letterWanted: false, guests: [teacher] });
    expect(await loadMyGuests("mem-b")).toEqual([teacher]);
    // A drops the teacher: B still lists them, so the guest row stays and is now B's.
    await saveRsvpDetails(a, { letterWanted: false, guests: [] });
    expect(fake.tables.elemental_demo_day_guests).toHaveLength(1);
    expect(fake.tables.elemental_demo_day_guests[0]).toMatchObject({ phone: "0812345678", invited_by_member_id: "mem-b" });
    // B drops them too: gone.
    await saveRsvpDetails(b, { letterWanted: false, guests: [] });
    expect(fake.tables.elemental_demo_day_guests).toHaveLength(0);
  });

  it("never deletes a guest row a student didn't create", async () => {
    const t = world();
    t.elemental_demo_day_guests.push({ id: "press-1", event_slug: ED, full_name: "นักข่าว", phone: "0811111111", guest_type: "press", invited_by_member_id: null });
    const fake = setup(t);
    const a = (await findInvitedStudent(user("user-a")))!;
    await saveAttendance(a, true);
    await saveRsvpDetails(a, { letterWanted: false, guests: [{ name: "นักข่าว", contact: "0811111111", relationship: "other", relationshipOther: "พี่" }] });
    await saveRsvpDetails(a, { letterWanted: false, guests: [] });
    expect(fake.tables.elemental_demo_day_guests.map((g) => g.id)).toEqual(["press-1"]);
  });

  it("gives every signature its own image file and removes the replaced one (Important 2)", async () => {
    const fake = setup();
    const a = (await findInvitedStudent(user("user-a")))!;
    await saveAttendance(a, true);
    await saveParentSignature("mem-a", signInput);
    const first = (await loadRsvp("mem-a"))!.parent_signature_path!;
    await saveParentSignature("mem-a", { ...signInput, parentName: "สมชาย", relationship: "พ่อ" });
    const second = (await loadRsvp("mem-a"))!.parent_signature_path!;
    expect(second).not.toBe(first);
    expect(second.startsWith(`${ED}/mem-a/`)).toBe(true);
    expect(fake.uploads.has(`hackathon-demo-day-signatures/${second}`)).toBe(true);
    expect(fake.uploads.has(`hackathon-demo-day-signatures/${first}`)).toBe(false);
  });

  it("shows staff a student with no island row who answered through the sign-up's team (Important 3)", async () => {
    const t = world();
    // Student B never linked Discord: no island row; the sign-up's web team maps to invited team 1.
    t.elemental_members = t.elemental_members.filter((m) => m.registration_member_id !== "mem-b");
    setup(t);
    const b = (await findInvitedStudent(user("user-b")))!;
    expect(b.teamId).toBe("team-1");
    await saveAttendance(b, true);
    await saveRsvpDetails(b, { letterWanted: true, letterSchool: "รร.บี", letterFullNameTh: "ด.ช.บี ทดสอบ", guests: [] });
    const list = await listAnswersForAdmin();
    expect(list.teams[0].students.map((s) => s.memberId)).toContain("mem-b");
    expect(await lettersCsv()).toContain("รร.บี");
  });
});

describe("the invitation letter", () => {
  it("issues the student's letter when they ask for one, and updates it when they fix the school", async () => {
    const fake = setup();
    const a = (await findInvitedStudent(user("user-a")))!;
    await saveAttendance(a, true);
    await saveRsvpDetails(a, { letterWanted: true, letterSchool: "รร.เอ", letterFullNameTh: "ด.ญ.เอ ทดสอบ", guests: [] });
    expect(fake.tables.elemental_demo_day_letters).toHaveLength(1);
    expect(fake.tables.elemental_demo_day_letters[0]).toMatchObject({ number: 27, school: "รร.เอ", full_name_th: "ด.ญ.เอ ทดสอบ", team_name: "เมนิเฟส", version: 1 });
    await saveRsvpDetails(a, { letterWanted: true, letterSchool: "รร.เอวิทยา", letterFullNameTh: "ด.ญ.เอ ทดสอบ", guests: [] });
    expect(fake.tables.elemental_demo_day_letters[0]).toMatchObject({ number: 27, school: "รร.เอวิทยา", version: 2 });
  });

  it("issues nothing when no letter is wanted", async () => {
    const fake = setup();
    const a = (await findInvitedStudent(user("user-a")))!;
    await saveAttendance(a, true);
    await saveRsvpDetails(a, { letterWanted: false, guests: [] });
    expect(fake.tables.elemental_demo_day_letters ?? []).toHaveLength(0);
  });
});

describe("test links (Angpao, 2026-12-09: a link to check the whole process)", () => {
  it("opens the real flow for a test student, end to end, and shows it to staff under Test", async () => {
    const fake = setup();
    const { tester, token } = await createTester({ fullName: "ทดสอบ ระบบ", teamName: "ทีมทดสอบ", discordUserId: "999999999999999999" }, "admin-1");
    const s = (await findTestStudent(token))!;
    expect(s).toMatchObject({ memberId: tester.id, teamName: "ทีมทดสอบ", teamId: null, test: true });
    await saveAttendance(s, true);
    await saveRsvpDetails(s, { letterWanted: true, letterSchool: "รร.ทดสอบ", letterFullNameTh: "ทดสอบ ระบบ", guests: [{ name: "ครู", contact: "0800000000", relationship: "teacher" }] });
    // The parent's link works for a test student too.
    const found = await findByParentToken(demoDayParentToken(tester.id));
    expect(found?.student.memberId).toBe(tester.id);
    expect(await saveParentSignature(tester.id, signInput)).toBe("ok");
    expect(fake.tables.elemental_demo_day_letters[0]).toMatchObject({ registration_member_id: tester.id, school: "รร.ทดสอบ" });
    const list = await listAnswersForAdmin();
    const test = list.teams.find((t) => t.plot === "test");
    expect(test?.students.map((x) => [x.memberId, x.state, x.guests])).toEqual([[tester.id, "done", 1]]);
    // Test answers never count in the real totals.
    expect(list.totals.invitedStudents).toBe(2);
  });

  it("stops working once revoked, and a made-up token finds nothing", async () => {
    setup();
    const { tester, token } = await createTester({ fullName: "ทดสอบ", teamName: "ทีมทดสอบ" }, "admin-1");
    await revokeTester(tester.id);
    expect(await findTestStudent(token)).toBeNull();
    expect(await findTestStudent("x".repeat(43))).toBeNull();
  });
});
