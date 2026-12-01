/** @jest-environment node */
import { NextRequest } from "next/server";

import { loadQaFeed } from "@/lib/hackathon/elemental/owner-qa-store";

import { GET } from "./route";

jest.mock("@/lib/hackathon/elemental/owner-qa-store", () => ({ loadQaFeed: jest.fn() }));

const SESSION = { org: "breathe-bkk", name: "Breathe", element: "air", startsAt: "2026-12-07T14:00:00+07:00", minutes: 60, meetUrl: "https://meet.google.com/abc-defg-hij" };

const get = (headers: Record<string, string> = {}) => GET(new NextRequest("https://www.passionseed.org/api/hackathon/elemental/owner-qa/feed", { headers }));

beforeEach(() => {
  jest.clearAllMocks();
  process.env.ELEMENTAL_QA_SECRET = "bot-secret";
  (loadQaFeed as jest.Mock).mockResolvedValue([SESSION]);
});

afterAll(() => {
  delete process.env.ELEMENTAL_QA_SECRET;
});

it("gives the bot the sessions with the shared secret, in a header or as a bearer token", async () => {
  const res = await get({ "x-elemental-qa-secret": "bot-secret" });
  expect(res.status).toBe(200);
  expect(await res.json()).toEqual({ sessions: [SESSION] });
  expect((await get({ authorization: "Bearer bot-secret" })).status).toBe(200);
});

it("refuses a wrong or missing secret", async () => {
  expect((await get()).status).toBe(401);
  expect((await get({ "x-elemental-qa-secret": "bot-secrex" })).status).toBe(401);
  expect((await get({ "x-elemental-qa-secret": "bot-secret-longer" })).status).toBe(401);
  expect(loadQaFeed).not.toHaveBeenCalled();
});

it("is off until the web has ELEMENTAL_QA_SECRET", async () => {
  delete process.env.ELEMENTAL_QA_SECRET;
  expect((await get({ "x-elemental-qa-secret": "" })).status).toBe(503);
});
