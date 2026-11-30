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

beforeEach(() => {
  jest.clearAllMocks();
  getRegistrationByToken.mockResolvedValue({ id: "reg-1", status: "paid", team: { id: "team-1", name: "Test Team" } });
  setHackathonTeamElement.mockResolvedValue({ state: "set", element: "fire", setBy: "team" });
});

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
