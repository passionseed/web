/**
 * @jest-environment node
 */
import { NextRequest } from "next/server";

const getRegistrationByToken = jest.fn();
const getTeamByCode = jest.fn();
const createTeam = jest.fn();
const setRegistrationTeam = jest.fn();
const teamSeatsTaken = jest.fn();
const teamSeatRows = jest.fn();
const releaseTeamSeats = jest.fn();
const teamChangeOpen = jest.fn();
const getTeamMemberForRemoval = jest.fn();

jest.mock("@/lib/supabase/hackathon-event-registrations", () => ({
  getRegistrationByToken: (...args: unknown[]) => getRegistrationByToken(...args),
  getTeamByCode: (...args: unknown[]) => getTeamByCode(...args),
  createTeam: (...args: unknown[]) => createTeam(...args),
  setRegistrationTeam: (...args: unknown[]) => setRegistrationTeam(...args),
  teamSeatsTaken: (...args: unknown[]) => teamSeatsTaken(...args),
  teamSeatRows: (...args: unknown[]) => teamSeatRows(...args),
  releaseTeamSeats: (...args: unknown[]) => releaseTeamSeats(...args),
  getTeamMemberForRemoval: (...args: unknown[]) => getTeamMemberForRemoval(...args),
}));
jest.mock("@/lib/hackathon/elemental/team-change", () => ({
  ...jest.requireActual("@/lib/hackathon/elemental/team-change"),
  teamChangeOpen: () => teamChangeOpen(),
}));

import { POST } from "./route";

const TOKEN = "a".repeat(32);
const CODE = "0123456789ab";
const URL = `http://localhost/api/hackathon/elemental/${TOKEN}/team`;

const solo = { id: "reg-1", status: "pending", memberCount: 1, amountBaht: 199, team: null, onBuddyPass: false };
const team = { id: "team-1", name: "ไฟป่า", inviteCode: CODE, roster: [{ name: "ต้น", paid: true }], spotsLeft: 4 };

async function post(payload: unknown, headers: Record<string, string> = { origin: "http://localhost" }) {
  const req = new NextRequest(URL, { method: "POST", body: JSON.stringify(payload), headers });
  const res = await POST(req, { params: Promise.resolve({ token: TOKEN }) });
  return { status: res.status, json: await res.json() };
}

beforeEach(() => {
  jest.clearAllMocks();
  getRegistrationByToken.mockResolvedValue(solo);
  getTeamByCode.mockResolvedValue(team);
  teamSeatsTaken.mockResolvedValue(2);
  teamSeatRows.mockResolvedValue([]);
  teamChangeOpen.mockReturnValue(true);
  createTeam.mockResolvedValue({ id: "team-2", inviteCode: "ba9876543210" });
  setRegistrationTeam.mockResolvedValue(undefined);
});

describe("join", () => {
  it("puts an unpaid solo sign-up in the team at the group price", async () => {
    const res = await post({ action: "join", code: "0123 4567" });
    expect(res).toEqual({ status: 200, json: { team: { name: "ไฟป่า", inviteCode: CODE }, amountBaht: 149 } });
    expect(getTeamByCode).toHaveBeenCalledWith("elemental-2026", "01234567", 5);
    expect(setRegistrationTeam).toHaveBeenCalledWith("reg-1", { id: "team-1", name: "ไฟป่า" }, 149);
  });

  it("takes a pasted invite link", async () => {
    await post({ action: "join", code: `https://passionseed.org/hackathon/join?team=${CODE}&src=team` });
    expect(getTeamByCode).toHaveBeenCalledWith("elemental-2026", CODE, 5);
  });

  it("leaves what a paid sign-up paid as it is", async () => {
    getRegistrationByToken.mockResolvedValue({ ...solo, status: "paid" });
    expect((await post({ action: "join", code: CODE })).json.amountBaht).toBe(199);
    expect(setRegistrationTeam).toHaveBeenCalledWith("reg-1", { id: "team-1", name: "ไฟป่า" }, 199);
  });

  it("refuses a code no team has, without looking up something that isn't a code", async () => {
    expect(await post({ action: "join", code: "hello" })).toEqual({ status: 404, json: { error: "team_not_found" } });
    expect(getTeamByCode).not.toHaveBeenCalled();
    getTeamByCode.mockResolvedValue(null);
    expect(await post({ action: "join", code: CODE })).toEqual({ status: 404, json: { error: "team_not_found" } });
    expect(setRegistrationTeam).not.toHaveBeenCalled();
  });

  it("refuses a full team and a sign-up already in a team", async () => {
    getTeamByCode.mockResolvedValue({ ...team, spotsLeft: 0 });
    expect(await post({ action: "join", code: CODE })).toEqual({ status: 409, json: { error: "team_full" } });
    getRegistrationByToken.mockResolvedValue({ ...solo, team: { ...team, id: "team-0" } });
    expect(await post({ action: "join", code: CODE })).toEqual({ status: 409, json: { error: "in_team" } });
    expect(setRegistrationTeam).not.toHaveBeenCalled();
  });

  it("takes the seat of a sign-up that didn't pay within the hold, and only that one", async () => {
    const long = new Date(Date.now() - 30 * 3_600_000).toISOString();
    const recent = new Date(Date.now() - 3_600_000).toISOString();
    teamSeatRows.mockResolvedValue([
      { id: "starter", status: "paid", memberCount: 1, joinedAt: long },
      { id: "p", status: "paid", memberCount: 1, joinedAt: long },
      { id: "r", status: "review", memberCount: 1, joinedAt: long },
      { id: "fresh", status: "pending", memberCount: 1, joinedAt: recent },
      { id: "stale", status: "pending", memberCount: 1, joinedAt: long },
    ]);
    teamSeatsTaken.mockResolvedValue(5);
    expect((await post({ action: "join", code: CODE })).status).toBe(200);
    expect(releaseTeamSeats).toHaveBeenCalledWith("team-1", ["stale"]);
  });

  it("refuses a team full of paid and fresh seats without taking anyone's", async () => {
    const recent = new Date(Date.now() - 3_600_000).toISOString();
    teamSeatRows.mockResolvedValue(
      ["a", "b", "c", "d", "e"].map((id) => ({ id, status: "pending", memberCount: 1, joinedAt: recent })),
    );
    expect(await post({ action: "join", code: CODE })).toEqual({ status: 409, json: { error: "team_full" } });
    expect(releaseTeamSeats).not.toHaveBeenCalled();
    expect(setRegistrationTeam).not.toHaveBeenCalled();
  });

  it("steps back out when someone else took the last seat at the same moment", async () => {
    teamSeatsTaken.mockResolvedValue(6);
    expect(await post({ action: "join", code: CODE })).toEqual({ status: 409, json: { error: "team_full" } });
    expect(setRegistrationTeam).toHaveBeenNthCalledWith(1, "reg-1", { id: "team-1", name: "ไฟป่า" }, 149);
    expect(setRegistrationTeam).toHaveBeenNthCalledWith(2, "reg-1", null, 199);
  });
});

describe("create", () => {
  it("starts a team and puts the sign-up in it", async () => {
    const res = await post({ action: "create", name: "  น้ำใส  " });
    expect(res).toEqual({ status: 200, json: { team: { name: "น้ำใส", inviteCode: "ba9876543210" }, amountBaht: 149 } });
    expect(createTeam).toHaveBeenCalledWith("elemental-2026", "น้ำใส");
    expect(setRegistrationTeam).toHaveBeenCalledWith("reg-1", { id: "team-2", name: "น้ำใส" }, 149);
  });

  it("refuses when the sign-up already has a team", async () => {
    getRegistrationByToken.mockResolvedValue({ ...solo, team });
    expect(await post({ action: "create", name: "น้ำใส" })).toEqual({ status: 409, json: { error: "in_team" } });
    expect(createTeam).not.toHaveBeenCalled();
  });
});

describe("leave", () => {
  it("takes an unpaid sign-up out of its team, back to the solo price", async () => {
    getRegistrationByToken.mockResolvedValue({ ...solo, amountBaht: 149, team });
    expect(await post({ action: "leave" })).toEqual({ status: 200, json: { team: null, amountBaht: 199 } });
    expect(setRegistrationTeam).toHaveBeenCalledWith("reg-1", null, 199);
  });

  it("keeps a buddy pass price and a paid amount", async () => {
    getRegistrationByToken.mockResolvedValue({ ...solo, amountBaht: 99, onBuddyPass: true, team });
    expect((await post({ action: "leave" })).json.amountBaht).toBe(99);
    getRegistrationByToken.mockResolvedValue({ ...solo, status: "paid", amountBaht: 149, team });
    expect((await post({ action: "leave" })).json.amountBaht).toBe(149);
  });

  it("refuses when there is no team to leave", async () => {
    expect(await post({ action: "leave" })).toEqual({ status: 409, json: { error: "not_in_team" } });
  });
});

describe("remove", () => {
  const MEMBER = "11111111-1111-4111-8111-111111111111";
  const starter = { ...solo, status: "paid", amountBaht: 149, team, isTeamStarter: true };
  const member = { id: MEMBER, teamId: "team-1", status: "pending", memberCount: 1, amountBaht: 149, onBuddyPass: false };

  it("takes a teammate out for the starter; an unpaid one goes back to the solo price", async () => {
    getRegistrationByToken.mockResolvedValue(starter);
    getTeamMemberForRemoval.mockResolvedValue(member);
    expect(await post({ action: "remove", memberId: MEMBER })).toEqual({ status: 200, json: { removed: MEMBER } });
    expect(setRegistrationTeam).toHaveBeenCalledWith(MEMBER, null, 199);
  });

  it("keeps what a paid teammate paid", async () => {
    getRegistrationByToken.mockResolvedValue(starter);
    getTeamMemberForRemoval.mockResolvedValue({ ...member, status: "paid" });
    await post({ action: "remove", memberId: MEMBER });
    expect(setRegistrationTeam).toHaveBeenCalledWith(MEMBER, null, 149);
  });

  it("refuses someone who didn't start the team", async () => {
    getRegistrationByToken.mockResolvedValue({ ...starter, isTeamStarter: false });
    getTeamMemberForRemoval.mockResolvedValue(member);
    expect(await post({ action: "remove", memberId: MEMBER })).toEqual({ status: 403, json: { error: "not_starter" } });
    expect(setRegistrationTeam).not.toHaveBeenCalled();
  });

  it("refuses a sign-up on another team", async () => {
    getRegistrationByToken.mockResolvedValue(starter);
    getTeamMemberForRemoval.mockResolvedValue({ ...member, teamId: "team-9" });
    expect(await post({ action: "remove", memberId: MEMBER })).toEqual({ status: 404, json: { error: "member_not_found" } });
    expect(setRegistrationTeam).not.toHaveBeenCalled();
  });

  it("refuses an id that isn't a uuid", async () => {
    getRegistrationByToken.mockResolvedValue(starter);
    expect((await post({ action: "remove", memberId: "nope" })).status).toBe(400);
  });

  it("is closed after the deadline", async () => {
    teamChangeOpen.mockReturnValue(false);
    expect(await post({ action: "remove", memberId: MEMBER })).toEqual({ status: 410, json: { error: "closed" } });
  });
});

describe("after the deadline", () => {
  it("refuses every team change", async () => {
    teamChangeOpen.mockReturnValue(false);
    expect(await post({ action: "join", code: CODE })).toEqual({ status: 410, json: { error: "closed" } });
    expect(await post({ action: "create", name: "น้ำใส" })).toEqual({ status: 410, json: { error: "closed" } });
    getRegistrationByToken.mockResolvedValue({ ...solo, team });
    expect(await post({ action: "leave" })).toEqual({ status: 410, json: { error: "closed" } });
    expect(setRegistrationTeam).not.toHaveBeenCalled();
    expect(createTeam).not.toHaveBeenCalled();
  });
});

describe("who may call", () => {
  it("refuses another site, an unknown token, a cancelled sign-up and a bad body", async () => {
    expect((await post({ action: "leave" }, { origin: "https://evil.example" })).status).toBe(403);
    expect(await post({ action: "dance" })).toEqual({ status: 400, json: { error: "invalid" } });
    getRegistrationByToken.mockResolvedValue({ ...solo, status: "cancelled", team });
    expect(await post({ action: "leave" })).toEqual({ status: 403, json: { error: "cancelled" } });
    getRegistrationByToken.mockResolvedValue(null);
    expect(await post({ action: "leave" })).toEqual({ status: 404, json: { error: "not_found" } });
    expect(setRegistrationTeam).not.toHaveBeenCalled();
  });
});

describe("switch", () => {
  const inTeam = { ...solo, amountBaht: 149, team: { ...team, id: "team-0", name: "น้ำแข็ง" } };

  it("moves a sign-up from its team to the friend's team, keeping the group price", async () => {
    getRegistrationByToken.mockResolvedValue(inTeam);
    const res = await post({ action: "switch", code: `https://passionseed.org/hackathon/join?team=${CODE}&src=team` });
    expect(res).toEqual({ status: 200, json: { team: { name: "ไฟป่า", inviteCode: CODE }, amountBaht: 149 } });
    expect(setRegistrationTeam).toHaveBeenCalledTimes(1);
    expect(setRegistrationTeam).toHaveBeenCalledWith("reg-1", { id: "team-1", name: "ไฟป่า" }, 149);
  });

  it("keeps what a paid sign-up paid, even the solo price", async () => {
    getRegistrationByToken.mockResolvedValue({ ...inTeam, status: "paid", amountBaht: 199 });
    expect((await post({ action: "switch", code: CODE })).json.amountBaht).toBe(199);
  });

  it("refuses a sign-up with no team, its own team, and a full team", async () => {
    expect(await post({ action: "switch", code: CODE })).toEqual({ status: 409, json: { error: "not_in_team" } });
    getRegistrationByToken.mockResolvedValue({ ...inTeam, team: team });
    expect(await post({ action: "switch", code: CODE })).toEqual({ status: 409, json: { error: "same_team" } });
    getRegistrationByToken.mockResolvedValue(inTeam);
    getTeamByCode.mockResolvedValue({ ...team, spotsLeft: 0 });
    expect(await post({ action: "switch", code: CODE })).toEqual({ status: 409, json: { error: "team_full" } });
    expect(setRegistrationTeam).not.toHaveBeenCalled();
  });

  it("goes back to the old team when someone took the last seat at the same moment", async () => {
    getRegistrationByToken.mockResolvedValue(inTeam);
    teamSeatsTaken.mockResolvedValue(6);
    expect(await post({ action: "switch", code: CODE })).toEqual({ status: 409, json: { error: "team_full" } });
    expect(setRegistrationTeam).toHaveBeenLastCalledWith("reg-1", { id: "team-0", name: "น้ำแข็ง" }, 149);
  });

  it("is closed after the team-change deadline", async () => {
    teamChangeOpen.mockReturnValue(false);
    getRegistrationByToken.mockResolvedValue(inTeam);
    expect(await post({ action: "switch", code: CODE })).toEqual({ status: 410, json: { error: "closed" } });
  });
});
