/** @jest-environment node */
import { b2 } from "@/lib/backblaze";

import { closeOwnerMentor, loadOwnerMentorView } from "../owner-mentor-store";
import { qaStaffDefaultKey, qaStaffKey } from "../owner-qa-key";
import { deleteOwnerQa, loadTakenQaSessions, loadQaBoard, loadQaFeed, loadQaStaff, loadStudentQa, qaKey, saveQaStaff, saveQaStaffDefault } from "../owner-qa-store";

jest.mock("@/lib/backblaze", () => ({
  b2: {
    publicUrl: (key: string) => `https://bucket.test/${key}`,
    listObjects: jest.fn(),
    putText: jest.fn(),
    deleteFile: jest.fn(async () => undefined),
    headObject: jest.fn(),
  },
}));
jest.mock("@/lib/hackathon/mentor-db", () => ({}));
jest.mock("@/lib/hackathon/mentor-slots-server", () => ({ ownerMentorMarkKey: (id: string) => `elemental-owners/_mentors/${id}.json` }));

process.env.ELEMENTAL_OWNER_LINK_SECRET = "test-secret";

const files: Record<string, unknown> = {};
const listing = () => Object.keys(files).map((key) => ({ key, size: 1, lastModified: new Date("2026-12-01T00:00:00Z") }));

function put(key: string, value: unknown) {
  files[key] = value;
}

const confirm = (org: string, mentor: boolean, credit: string) => ({
  v: 1,
  org,
  element: "fire",
  name: "Owner Person",
  title: "",
  credit,
  email: "owner@example.com",
  roles: { clip: true, judge: false, demoDay: false, mentor },
  terms: [],
  savedAt: "2026-11-30T00:00:00.000Z",
});
const session = (org: string, startsAt: string, minutes = 60) => ({ v: 1, org, element: "fire", startsAt, minutes, savedAt: "2026-12-01T00:00:00.000Z" });

beforeEach(() => {
  for (const k of Object.keys(files)) delete files[k];
  jest.clearAllMocks();
  (b2.listObjects as jest.Mock).mockImplementation(async (prefix: string) => listing().filter((o) => o.key.startsWith(prefix)));
  (b2.headObject as jest.Mock).mockImplementation(async (key: string) => (key in files ? { size: 1 } : null));
  global.fetch = jest.fn(async (url: string) => {
    const key = String(url).replace("https://bucket.test/", "");
    return key in files ? new Response(JSON.stringify(files[key]), { status: 200 }) : new Response(null, { status: 404 });
  }) as unknown as typeof fetch;

  // An invited org with the mentor role and a session; a self-registered org not approved yet; an org that turned mentor off.
  put("elemental-owners/breathe-bkk/_confirm/1_a.json", confirm("breathe-bkk", true, "Breathe Bangkok"));
  put(qaKey("breathe-bkk"), session("breathe-bkk", "2026-12-07T14:00:00+07:00"));
  put(qaStaffKey("breathe-bkk"), { host: "Pim", meetUrl: "https://meet.google.com/abc-defg-hij", updatedAt: "2026-12-02T00:00:00.000Z" });
  put("elemental-owners/river-k3f9q/_org.json", { v: 1, name: "River", element: "fire", mentorOnly: false, source: "self", createdAt: "2026-11-30T00:00:00.000Z" });
  put("elemental-owners/river-k3f9q/_confirm/1_b.json", confirm("river-k3f9q", true, "River Group"));
  put(qaKey("river-k3f9q"), session("river-k3f9q", "2026-12-06T10:00:00+07:00", 30));
  put("elemental-owners/gone-org/_confirm/1_c.json", confirm("gone-org", false, "Gone"));
  put(qaKey("gone-org"), session("gone-org", "2026-12-08T10:00:00+07:00"));
});

describe("the board", () => {
  it("shows students only sessions of approved orgs whose owner still has the mentor role", async () => {
    const board = await loadQaBoard();
    expect(board.map((s) => [s.org, s.name, s.visible, s.awaitingApproval])).toEqual([
      ["river-k3f9q", "River Group", false, true],
      ["breathe-bkk", "Breathe Bangkok", true, false],
      ["gone-org", "Gone", false, false],
    ]);
    // Only sessions students see block a time: an unapproved self-registered
    // org (anyone can register one) or an owner with mentor off can't squat it.
    expect((await loadTakenQaSessions()).map((s) => s.org)).toEqual(["breathe-bkk"]);
  });

  it("gives the bot's feed the Meet link from the HMAC-named staff file, and no contacts", async () => {
    const feed = await loadQaFeed();
    expect(feed).toEqual([
      { org: "breathe-bkk", name: "Breathe Bangkok", element: "fire", startsAt: "2026-12-07T14:00:00+07:00", minutes: 60, meetUrl: "https://meet.google.com/abc-defg-hij" },
    ]);
    expect(JSON.stringify(feed)).not.toContain("example.com");
  });

  it("puts the link on the student list until the session ends, and only when links may show", async () => {
    const dayBefore = await loadStudentQa(Date.parse("2026-12-06T09:00:00+07:00"), true);
    const during = await loadStudentQa(Date.parse("2026-12-07T14:30:00+07:00"), true);
    const after = await loadStudentQa(Date.parse("2026-12-07T15:00:00+07:00"), true);
    const signedOut = await loadStudentQa(Date.parse("2026-12-07T13:55:00+07:00"), false);
    expect(dayBefore[0].meetUrl).toBe("https://meet.google.com/abc-defg-hij");
    expect(during[0].meetUrl).toBe("https://meet.google.com/abc-defg-hij");
    expect(after[0].meetUrl).toBeNull();
    expect(signedOut[0].meetUrl).toBeNull();
    expect(JSON.stringify(during)).not.toContain("breathe-bkk");
  });
});

describe("sessions staff gave (a Q&A link or the admin page)", () => {
  it("shows them to students and blocks the time, even with the mentor role off or no confirmation", async () => {
    // Agreed a Q&A by email, but the confirmation has mentor off.
    put("elemental-owners/cmu-air/_confirm/1_d.json", confirm("cmu-air", false, "CMU"));
    put(qaKey("cmu-air"), { ...session("cmu-air", "2026-12-09T17:00:00+07:00"), via: "staff" });
    // A sponsor with no confirmation: the name comes from its link.
    put(qaKey("sponsor-co"), { ...session("sponsor-co", "2026-12-06T13:00:00+07:00"), via: "link", name: "Sponsor Co" });
    const board = await loadQaBoard();
    const row = (org: string) => board.find((s) => s.org === org);
    expect([row("cmu-air")?.name, row("cmu-air")?.visible]).toEqual(["CMU", true]);
    expect([row("sponsor-co")?.name, row("sponsor-co")?.visible]).toEqual(["Sponsor Co", true]);
    expect((await loadTakenQaSessions()).map((s) => s.org)).toEqual(["sponsor-co", "breathe-bkk", "cmu-air"]);
  });

  it("still hides a link session of a self-registered org staff haven't approved", async () => {
    put(qaKey("river-k3f9q"), { ...session("river-k3f9q", "2026-12-06T10:00:00+07:00", 30), via: "link" });
    expect((await loadQaBoard()).find((s) => s.org === "river-k3f9q")?.visible).toBe(false);
  });
});

describe("the shared Meet room", () => {
  it("gives every session the default room unless staff set the org's own", async () => {
    put(qaStaffDefaultKey(), { host: "", meetUrl: "https://meet.google.com/aaa-bbbb-ccc", updatedAt: "2026-12-03T00:00:00.000Z" });
    put("elemental-owners/cmu-air/_confirm/1_d.json", confirm("cmu-air", true, "CMU"));
    put(qaKey("cmu-air"), session("cmu-air", "2026-12-09T17:00:00+07:00"));
    const feed = await loadQaFeed();
    expect(feed.find((s) => s.org === "cmu-air")?.meetUrl).toBe("https://meet.google.com/aaa-bbbb-ccc");
    // breathe-bkk's own link wins, and its host stays.
    expect(feed.find((s) => s.org === "breathe-bkk")?.meetUrl).toBe("https://meet.google.com/abc-defg-hij");
    expect(qaStaffDefaultKey()).not.toContain("default");
  });

  it("leaves the default out when asked (a session students don't see)", async () => {
    put(qaStaffDefaultKey(), { host: "", meetUrl: "https://meet.google.com/aaa-bbbb-ccc", updatedAt: "2026-12-03T00:00:00.000Z" });
    expect(await loadQaStaff("river-k3f9q", { fallback: false })).toBeNull();
    expect((await loadQaStaff("river-k3f9q"))?.meetUrl).toBe("https://meet.google.com/aaa-bbbb-ccc");
  });

  it("saves the default at its own private key", async () => {
    await saveQaStaffDefault({ host: "", meetUrl: "https://meet.google.com/aaa-bbbb-ccc" }, new Date("2026-12-03T00:00:00Z"));
    expect((b2.putText as jest.Mock).mock.calls[0][0]).toBe(qaStaffDefaultKey());
  });
});

describe("staff fields and deleting", () => {
  it("writes staff fields to the HMAC key, never under the org's folder", async () => {
    await saveQaStaff("breathe-bkk", { host: "Pim", meetUrl: null }, new Date("2026-12-02T00:00:00Z"));
    const [key, body] = (b2.putText as jest.Mock).mock.calls[0];
    expect(key).toBe(qaStaffKey("breathe-bkk"));
    expect(key).not.toContain("breathe-bkk");
    expect(JSON.parse(body)).toEqual({ host: "Pim", meetUrl: null, updatedAt: "2026-12-02T00:00:00.000Z" });
  });

  it("deletes the session and its staff file", async () => {
    await deleteOwnerQa("breathe-bkk");
    expect((b2.deleteFile as jest.Mock).mock.calls.map(([k]) => k)).toEqual([qaKey("breathe-bkk"), qaStaffKey("breathe-bkk")]);
  });

  it("turning mentor off deletes the owner's session", async () => {
    await closeOwnerMentor("breathe-bkk");
    expect(b2.deleteFile).toHaveBeenCalledWith(qaKey("breathe-bkk"));
  });
});

describe("loadOwnerMentorView", () => {
  it("hands the owner page the session as one cell, with no bookings", async () => {
    expect(await loadOwnerMentorView("breathe-bkk")).toEqual({ mentorId: "breathe-bkk", approved: true, cells: ["2026-12-07T14:00/60"], bookings: [] });
    expect(await loadOwnerMentorView("river-k3f9q")).toEqual({ mentorId: "river-k3f9q", approved: false, cells: ["2026-12-06T10:00/30"], bookings: [] });
    expect(await loadOwnerMentorView("nobody-yet")).toEqual({ mentorId: null, approved: true, cells: [], bookings: [] });
  });
});
