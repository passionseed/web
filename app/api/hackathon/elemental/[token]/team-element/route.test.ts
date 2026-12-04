/**
 * @jest-environment node
 */
import { NextRequest } from "next/server";

const getRegistrationByToken = jest.fn();
const setHackathonTeamElement = jest.fn();

jest.mock("@/lib/supabase/hackathon-event-registrations", () => ({
  getRegistrationByToken: (...args: unknown[]) => getRegistrationByToken(...args),
}));
jest.mock("@/lib/supabase/elemental-bridge", () => ({
  setHackathonTeamElement: (...args: unknown[]) => setHackathonTeamElement(...args),
}));

import { teamElementLocked } from "@/lib/hackathon/elemental/teamElementLock";

import { POST } from "./route";

const TOKEN = "a".repeat(32);

async function pick(body: unknown, origin = "http://localhost") {
  const req = new NextRequest(`http://localhost/api/hackathon/elemental/${TOKEN}/team-element`, {
    method: "POST",
    headers: { "Content-Type": "application/json", origin },
    body: JSON.stringify(body),
  });
  const res = await POST(req, { params: Promise.resolve({ token: TOKEN }) });
  return { status: res.status, json: await res.json() };
}

// Before the element lock (Fri 4 Dec 18:00 Bangkok), so these tests don't
// start failing once the real clock passes it.
const BEFORE_LOCK = Date.parse("2026-12-04T09:00:00+07:00");

beforeEach(() => {
  jest.clearAllMocks();
  jest.useFakeTimers({ now: BEFORE_LOCK, doNotFake: ["nextTick", "setImmediate"] });
  getRegistrationByToken.mockResolvedValue({ id: "reg-1", status: "paid", team: { id: "team-1", name: "Test Team" } });
  setHackathonTeamElement.mockResolvedValue({ state: "set", element: "fire", setBy: "team" });
});

afterEach(() => jest.useRealTimers());

it("a paid member on a team sets the team's element, as the team", async () => {
  const { status, json } = await pick({ element: " Fire " });
  expect(status).toBe(200);
  expect(json).toEqual({ state: "set", element: "fire" });
  expect(setHackathonTeamElement).toHaveBeenCalledWith("team-1", "fire", "team");
});

it("a member may change it again later", async () => {
  setHackathonTeamElement.mockResolvedValue({ state: "set", element: "water", setBy: "team", previous: "fire" });
  const { status, json } = await pick({ element: "water" });
  expect(status).toBe(200);
  expect(json).toEqual({ state: "set", element: "water" });
  expect(setHackathonTeamElement).toHaveBeenCalledWith("team-1", "water", "team");
});

it.each(["pending", "review", "cancelled"])("refuses a %s sign-up", async (s) => {
  getRegistrationByToken.mockResolvedValue({ id: "reg-1", status: s, team: { id: "team-1", name: "Test Team" } });
  expect((await pick({ element: "fire" })).status).toBe(403);
  expect(setHackathonTeamElement).not.toHaveBeenCalled();
});

it("refuses a solo sign-up, an unknown token, a bad element and another origin", async () => {
  getRegistrationByToken.mockResolvedValueOnce({ id: "reg-1", status: "paid", team: null });
  expect((await pick({ element: "fire" })).status).toBe(403);
  getRegistrationByToken.mockResolvedValueOnce(null);
  expect((await pick({ element: "fire" })).status).toBe(404);
  expect((await pick({ element: "lava" })).status).toBe(400);
  expect((await pick({ element: "fire" }, "https://evil.example")).status).toBe(403);
  expect(setHackathonTeamElement).not.toHaveBeenCalled();
});

describe("the element lock (Fri 4 Dec 18:00 Bangkok)", () => {
  afterEach(() => jest.useRealTimers());

  it("is open one minute before and locked from 18:00 on", () => {
    expect(teamElementLocked(Date.parse("2026-12-04T17:59:00+07:00"))).toBe(false);
    expect(teamElementLocked(Date.parse("2026-12-04T18:00:00+07:00"))).toBe(true);
    expect(teamElementLocked(Date.parse("2026-12-10T20:00:00+07:00"))).toBe(true);
  });

  it("refuses a member's change after the lock, before touching the database", async () => {
    jest.useFakeTimers({ now: Date.parse("2026-12-04T18:00:00+07:00"), doNotFake: ["nextTick", "setImmediate"] });
    const { status, json } = await pick({ element: "fire" });
    expect(status).toBe(409);
    expect(json).toEqual({ error: "locked" });
    expect(getRegistrationByToken).not.toHaveBeenCalled();
    expect(setHackathonTeamElement).not.toHaveBeenCalled();
  });

  it("still lets a member set it on the morning of the opening", async () => {
    jest.useFakeTimers({ now: Date.parse("2026-12-04T09:00:00+07:00"), doNotFake: ["nextTick", "setImmediate"] });
    expect((await pick({ element: "fire" })).status).toBe(200);
  });
});
