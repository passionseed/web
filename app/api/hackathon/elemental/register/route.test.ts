/** @jest-environment node */
import { after, NextRequest } from "next/server";

import { POST } from "@/app/api/hackathon/elemental/register/route";
import { checkRateLimit } from "@/lib/expert-interview/rate-limiter";
import { sendMyPageEmail } from "@/lib/hackathon/elemental/registration-email";
import {
  createRegistration,
  createTeam,
  existingSignupEmails,
  getBuddyPass,
  getTeamById,
  getTeamByInviteCode,
  payTokensForEmail,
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
  elementalRegistrationOpen: () => true,
}));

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

function post(body: unknown) {
  return POST(
    new NextRequest("http://localhost/api/hackathon/elemental/register", {
      method: "POST",
      body: JSON.stringify(body),
      headers: { "Content-Type": "application/json" },
    }),
  );
}

const mockedExisting = jest.mocked(existingSignupEmails);

beforeEach(() => {
  jest.clearAllMocks();
  mockedCreate.mockResolvedValue({ id: "friend-1", payToken: "f".repeat(32) });
  mockedExisting.mockResolvedValue([]);
  jest.mocked(checkRateLimit).mockResolvedValue({ allowed: true } as Awaited<ReturnType<typeof checkRateLimit>>);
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
    await jest.mocked(after).mock.calls[0][0]();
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
    jest.mocked(checkRateLimit).mockResolvedValue({ allowed: false } as Awaited<ReturnType<typeof checkRateLimit>>);
    const res = await post({ ...friend, teamMode: "solo" });
    expect(res.status).toBe(429);
    expect(after).not.toHaveBeenCalled();
  });
});
