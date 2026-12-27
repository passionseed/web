/** @jest-environment node */
import { after, NextRequest } from "next/server";

import { POST } from "@/app/api/hackathon/elemental/register/route";
import { checkRateLimit } from "@/lib/expert-interview/rate-limiter";
import { sendMyPageEmail } from "@/lib/hackathon/elemental/registration-email";
import {
  createRegistration,
  createTeam,
  discardNewRegistration,
  existingSignupEmails,
  getBuddyPass,
  getTeamById,
  getTeamByInviteCode,
  payTokensForEmail,
  setRegistrationTeam,
  teamSeatRows,
  teamSeatsTaken,
  type BuddyPassLookup,
} from "@/lib/supabase/hackathon-event-registrations";

jest.mock("next/server", () => ({
  ...jest.requireActual("next/server"),
  after: jest.fn(),
}));
jest.mock("@/lib/hackathon/elemental/notify", () => ({ notifyElementalSignup: jest.fn() }));
jest.mock("@/lib/supabase/hackathon-event-registrations", () => ({
  createRegistration: jest.fn(),
  createTeam: jest.fn(),
  discardNewRegistration: jest.fn(),
  releaseTeamSeats: jest.fn(),
  setRegistrationTeam: jest.fn(),
  teamSeatRows: jest.fn(),
  teamSeatsTaken: jest.fn(),
  existingSignupEmails: jest.fn(),
  payTokensForEmail: jest.fn(),
  getBuddyPass: jest.fn(),
  getTeamById: jest.fn(),
  getTeamByInviteCode: jest.fn(),
  isUniqueViolation: (e: unknown) => (e as { code?: string } | null)?.code === "23505",
}));
jest.mock("@/lib/hackathon/elemental/registration-email", () => ({ sendRegistrationEmail: jest.fn(), sendMyPageEmail: jest.fn() }));
jest.mock("@/lib/expert-interview/rate-limiter", () => ({ checkRateLimit: jest.fn() }));
jest.mock("@/lib/hackathon/elemental/registration", () => ({
  ...jest.requireActual("@/lib/hackathon/elemental/registration"),
  elementalRegistrationOpen: () => mockSignupOpen(),
  elementalTeamSignupOpen: () => mockTeamSignupOpen(),
}));
const mockSignupOpen = jest.fn(() => true);
const mockTeamSignupOpen = jest.fn(() => true);

const mockedCreate = jest.mocked(createRegistration);
const mockedPass = jest.mocked(getBuddyPass);

const friend = {
  members: [{ fullName: "Mew Friend", nickname: "Mew", age: 21, school: "Chula" }],
  contactEmail: "mew@example.com",
  contactPhone: "0899999999",
  noRefundAck: true,
};

const pass = (patch: Partial<BuddyPassLookup> = {}): BuddyPassLookup => ({
  state: "available",
  registrationId: "sender-1",
  teamId: null,
  senderName: "Big",
  contactEmail: "big@example.com",
  contactPhone: "0812345678",
  ...patch,
});

function post(body: unknown, headers: Record<string, string> = { origin: "http://localhost" }) {
  return POST(
    new NextRequest("http://localhost/api/hackathon/elemental/register", {
      method: "POST",
      body: JSON.stringify(body),
      headers: { "Content-Type": "application/json", ...headers },
    }),
  );
}

const allowed = (yes: boolean) => ({ allowed: yes }) as Awaited<ReturnType<typeof checkRateLimit>>;

const mockedExisting = jest.mocked(existingSignupEmails);

beforeEach(() => {
  jest.clearAllMocks();
  mockedCreate.mockResolvedValue({ id: "friend-1", payToken: "f".repeat(32) });
  mockedExisting.mockResolvedValue([]);
  jest.mocked(checkRateLimit).mockResolvedValue(allowed(true));
  jest.mocked(teamSeatRows).mockResolvedValue([]);
  jest.mocked(teamSeatsTaken).mockResolvedValue(2);
  mockSignupOpen.mockReturnValue(true);
  mockTeamSignupOpen.mockReturnValue(true);
});

describe("buddy pass sign-up", () => {
  const body = { ...friend, teamMode: "buddy", passCode: "0123456789ab", buddyOwe: "mala" };

  it("charges ฿99 whatever the client sends, and links the friend to the sender", async () => {
    mockedPass.mockResolvedValue(pass());
    const res = await post({ ...body, amountBaht: 1 });
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ payToken: "f".repeat(32), amountBaht: 99 });
    expect(mockedCreate).toHaveBeenCalledWith(
      "elemental-2026",
      expect.objectContaining({ teamMode: "buddy", source: "buddy" }),
      99,
      null,
      { fromRegistrationId: "sender-1", owe: "mala" },
    );
  });

  it("puts the friend in the team the sender has joined, while it has a seat", async () => {
    const team = { id: "team-1", name: "ไฟป่า", inviteCode: "0123456789ab", roster: [], spotsLeft: 1 };
    mockedPass.mockResolvedValue(pass({ teamId: "team-1" }));
    jest.mocked(getTeamById).mockResolvedValue(team);
    await post(body);
    expect(getTeamById).toHaveBeenCalledWith("team-1", 5);
    expect(mockedCreate).toHaveBeenLastCalledWith("elemental-2026", expect.anything(), 99, team, expect.anything());

    jest.mocked(getTeamById).mockResolvedValue({ ...team, spotsLeft: 0 });
    await post(body);
    expect(mockedCreate).toHaveBeenLastCalledWith("elemental-2026", expect.anything(), 99, null, expect.anything());
  });

  it.each(["locked", "used", "invalid"] as const)("refuses a %s pass", async (state) => {
    mockedPass.mockResolvedValue(pass({ state }));
    const res = await post(body);
    expect(res.status).toBe(409);
    await expect(res.json()).resolves.toEqual({ error: `pass_${state}` });
    expect(mockedCreate).not.toHaveBeenCalled();
  });

  it("refuses the sender using their own pass", async () => {
    mockedPass.mockResolvedValue(pass({ contactPhone: "0899999999" }));
    const res = await post(body);
    await expect(res.json()).resolves.toEqual({ error: "pass_self" });
    expect(mockedCreate).not.toHaveBeenCalled();
  });

  it("turns a lost race (unique index) into pass_used", async () => {
    mockedPass.mockResolvedValue(pass());
    mockedCreate.mockRejectedValue({ code: "23505" });
    const res = await post(body);
    expect(res.status).toBe(409);
    await expect(res.json()).resolves.toEqual({ error: "pass_used" });
  });

  it("is for one person only", async () => {
    const res = await post({ ...body, members: [friend.members[0], friend.members[0]] });
    expect(res.status).toBe(400);
    expect(mockedPass).not.toHaveBeenCalled();
  });

  it("needs a well-formed pass code", async () => {
    const res = await post({ ...body, passCode: "nope" });
    expect(res.status).toBe(400);
  });
});

describe("existing modes are unchanged", () => {
  it("solo pays ฿199 and never touches a pass", async () => {
    const res = await post({ ...friend, teamMode: "solo", passCode: "0123456789ab" });
    await expect(res.json()).resolves.toMatchObject({ amountBaht: 199 });
    expect(mockedPass).not.toHaveBeenCalled();
    expect(mockedCreate).toHaveBeenCalledWith("elemental-2026", expect.anything(), 199, null);
  });

  it("create pays ฿149", async () => {
    jest.mocked(createTeam).mockResolvedValue({ id: "t1", inviteCode: "0123456789ab" });
    const res = await post({ ...friend, teamMode: "create", teamName: "Fire" });
    await expect(res.json()).resolves.toMatchObject({ amountBaht: 149 });
  });

  it("join pays ฿149", async () => {
    jest.mocked(getTeamByInviteCode).mockResolvedValue({
      id: "t1",
      name: "Fire",
      inviteCode: "0123456789ab",
      roster: [],
      spotsLeft: 4,
    });
    const res = await post({ ...friend, teamMode: "join", inviteCode: "0123456789ab" });
    await expect(res.json()).resolves.toMatchObject({ amountBaht: 149 });
  });
});

describe("after sign-up closes, until team changes close", () => {
  beforeEach(() => mockSignupOpen.mockReturnValue(false));

  it("still lets a friend join a team on its invite link", async () => {
    jest.mocked(getTeamByInviteCode).mockResolvedValue({ id: "t1", name: "Fire", inviteCode: "0123456789ab", roster: [], spotsLeft: 4 });
    const res = await post({ ...friend, teamMode: "join", inviteCode: "0123456789ab" });
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toMatchObject({ amountBaht: 149 });
  });

  it.each([
    ["solo", {}],
    ["create", { teamName: "Fire" }],
    ["buddy", { passCode: "0123456789ab" }],
  ])("turns away %s", async (teamMode, extra) => {
    const res = await post({ ...friend, teamMode, ...extra });
    expect(res.status).toBe(410);
    expect(mockedCreate).not.toHaveBeenCalled();
    expect(createTeam).not.toHaveBeenCalled();
  });

  it("turns away everyone once team changes close too", async () => {
    mockTeamSignupOpen.mockReturnValue(false);
    const res = await post({ ...friend, teamMode: "join", inviteCode: "0123456789ab" });
    expect(res.status).toBe(410);
    expect(getTeamByInviteCode).not.toHaveBeenCalled();
  });
});

describe("one person, one sign-up", () => {
  const team = { id: "t1", name: "Fire", inviteCode: "0123456789ab", roster: [], spotsLeft: 4 };

  it("looks up the email and both forms of the phone", async () => {
    await post({ ...friend, teamMode: "solo" });
    expect(mockedExisting).toHaveBeenCalledWith("elemental-2026", "mew@example.com", ["0899999999", "+66899999999"]);
    expect(mockedCreate).toHaveBeenCalled();
  });

  it("turns away a second sign-up and emails the page links to the address on file", async () => {
    mockedExisting.mockResolvedValue(["first@example.com"]);
    jest.mocked(payTokensForEmail).mockResolvedValue(["a".repeat(32)]);
    jest.mocked(getTeamByInviteCode).mockResolvedValue(team);
    const res = await post({ ...friend, teamMode: "join", inviteCode: "0123456789ab" });
    expect(res.status).toBe(409);
    await expect(res.json()).resolves.toEqual({ error: "already_signed_up" });
    expect(mockedCreate).not.toHaveBeenCalled();
    expect(createTeam).not.toHaveBeenCalled();

    // The email goes out after the answer, to the address the sign-up was made with, with the team ready to join.
    await (jest.mocked(after).mock.calls[0][0] as () => Promise<unknown>)();
    expect(payTokensForEmail).toHaveBeenCalledWith("elemental-2026", "first@example.com");
    expect(sendMyPageEmail).toHaveBeenCalledWith({ to: "first@example.com", payTokens: ["a".repeat(32)], joinCode: "0123456789ab" });
  });

  it("never starts a team for a second sign-up", async () => {
    mockedExisting.mockResolvedValue(["mew@example.com"]);
    const res = await post({ ...friend, teamMode: "create", teamName: "Fire" });
    expect(res.status).toBe(409);
    expect(createTeam).not.toHaveBeenCalled();
  });

  it("lets someone else on the same email or phone sign up (newPerson)", async () => {
    mockedExisting.mockResolvedValue(["mew@example.com"]);
    const res = await post({ ...friend, teamMode: "solo", newPerson: true });
    expect(res.status).toBe(200);
    expect(mockedExisting).not.toHaveBeenCalled();
    expect(mockedCreate).toHaveBeenCalled();
  });

  it("stops answering after too many duplicates from one network", async () => {
    mockedExisting.mockResolvedValue(["mew@example.com"]);
    // The sign-up limits pass; the duplicate answers' own limit is spent.
    jest.mocked(checkRateLimit)
      .mockResolvedValueOnce(allowed(true))
      .mockResolvedValueOnce(allowed(true))
      .mockResolvedValueOnce(allowed(false));
    const res = await post({ ...friend, teamMode: "solo" });
    expect(res.status).toBe(429);
    expect(after).not.toHaveBeenCalled();
  });
});

describe("limits and where the form posts from", () => {
  it("refuses a post from another site or with no origin", async () => {
    expect((await post({ ...friend, teamMode: "solo" }, { origin: "https://evil.example" })).status).toBe(403);
    expect((await post({ ...friend, teamMode: "solo" }, {})).status).toBe(403);
    expect(mockedCreate).not.toHaveBeenCalled();
  });

  it("counts sign-ups per network and per email, hashed", async () => {
    await post({ ...friend, teamMode: "solo" });
    const calls = jest.mocked(checkRateLimit).mock.calls;
    expect(calls.slice(0, 2)).toEqual([
      [expect.stringMatching(/^[0-9a-f]{64}$/), 120],
      [expect.stringMatching(/^[0-9a-f]{64}$/), 5],
    ]);
    expect(JSON.stringify(calls)).not.toContain("mew@example.com");
  });

  it.each([
    ["network", [false, true]],
    ["email", [true, false]],
  ])("turns away a sign-up over the %s limit before saving anything", async (_, [ip, email]) => {
    jest.mocked(checkRateLimit).mockResolvedValueOnce(allowed(ip)).mockResolvedValueOnce(allowed(email));
    const res = await post({ ...friend, teamMode: "solo" });
    expect(res.status).toBe(429);
    await expect(res.json()).resolves.toEqual({ error: "rate_limited" });
    expect(mockedExisting).not.toHaveBeenCalled();
    expect(mockedCreate).not.toHaveBeenCalled();
  });

  it("checks the limits on a newPerson sign-up too", async () => {
    jest.mocked(checkRateLimit).mockResolvedValue(allowed(false));
    expect((await post({ ...friend, teamMode: "solo", newPerson: true })).status).toBe(429);
  });
});

describe("joining a team on its invite link", () => {
  const team = { id: "t1", name: "Fire", inviteCode: "0123456789ab", roster: [], spotsLeft: 1 };
  const join = { ...friend, teamMode: "join", inviteCode: "0123456789ab" };

  it("counts the team again after saving, and deletes the sign-up if the last seat went to someone else", async () => {
    jest.mocked(getTeamByInviteCode).mockResolvedValue(team);
    jest.mocked(teamSeatsTaken).mockResolvedValue(6);
    const res = await post(join);
    expect(res.status).toBe(409);
    await expect(res.json()).resolves.toEqual({ error: "team_full" });
    expect(discardNewRegistration).toHaveBeenCalledWith("friend-1");
    expect(after).not.toHaveBeenCalled();
  });

  it("lets only one of two students who join at the same moment take the last seat", async () => {
    // A team of 4 with one seat left, in memory: each call waits a tick, so the two requests interleave.
    const tick = () => new Promise((r) => setImmediate(r));
    const table = ["a", "b", "c", "d"].map((id) => ({ id, teamId: "t1", status: "paid" as const, memberCount: 1 }));
    let next = 0;
    jest.mocked(getTeamByInviteCode).mockResolvedValue(team);
    jest.mocked(teamSeatRows).mockImplementation(async (teamId) => {
      await tick();
      return table.filter((r) => r.teamId === teamId).map((r) => ({ ...r, joinedAt: "2026-12-01T00:00:00Z" }));
    });
    jest.mocked(teamSeatsTaken).mockImplementation(async (teamId) => {
      await tick();
      return table.filter((r) => r.teamId === teamId).length;
    });
    mockedCreate.mockImplementation(async (_slug, _input, _amount, inTeam) => {
      await tick();
      const id = `new-${++next}`;
      table.push({ id, teamId: inTeam!.id, status: "pending" as never, memberCount: 1 });
      return { id, payToken: String(next).repeat(32) };
    });
    jest.mocked(discardNewRegistration).mockImplementation(async (id) => {
      await tick();
      table.splice(table.findIndex((r) => r.id === id), 1);
    });

    const [first, second] = await Promise.all([
      post(join),
      post({ ...join, contactEmail: "fon@example.com", contactPhone: "0811111111" }),
    ]);
    const statuses = [first.status, second.status];
    expect(statuses.filter((s) => s === 200).length).toBeLessThanOrEqual(1);
    expect(table.filter((r) => r.teamId === "t1")).toHaveLength(statuses.includes(200) ? 5 : 4);
  });
});

describe("a buddy joining the pass holder's team", () => {
  it("stays signed up on their own when the last seat went to someone else at the same moment", async () => {
    const team = { id: "team-1", name: "ไฟป่า", inviteCode: "0123456789ab", roster: [], spotsLeft: 1 };
    mockedPass.mockResolvedValue(pass({ teamId: "team-1" }));
    jest.mocked(getTeamById).mockResolvedValue(team);
    jest.mocked(teamSeatsTaken).mockResolvedValue(6);
    const res = await post({ ...friend, teamMode: "buddy", passCode: "0123456789ab" });
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ payToken: "f".repeat(32), amountBaht: 99 });
    expect(setRegistrationTeam).toHaveBeenCalledWith("friend-1", null, 99);
    expect(mockedCreate).toHaveBeenCalledTimes(1);
  });
});
