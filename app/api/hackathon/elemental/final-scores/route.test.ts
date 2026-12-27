/** @jest-environment node */
import { NextRequest } from "next/server";

import { resolveScoringJudge } from "@/lib/hackathon/elemental/final-score-access";
import { FinalScoresLockedError, loadScoresLock, loadScoringTeams, saveScore } from "@/lib/supabase/elemental-final-scores";

import { POST } from "./route";

jest.mock("@/lib/expert-interview/rate-limiter", () => ({ checkRateLimit: async () => ({ allowed: true }) }));
jest.mock("@/lib/hackathon/elemental/final-score-access", () => ({ resolveScoringJudge: jest.fn() }));
jest.mock("@/lib/supabase/elemental-final-scores", () => {
  class FinalScoresLockedError extends Error {}
  return { FinalScoresLockedError, loadScoresLock: jest.fn(), loadScoringTeams: jest.fn(), saveScore: jest.fn() };
});

const MINE = "11111111-1111-4111-8111-111111111111";
const NOT_HANDED_IN = "22222222-2222-4222-8222-222222222222";
const OTHER_ELEMENT = "33333333-3333-4333-8333-333333333333";
const NOT_FINALIST = "44444444-4444-4444-8444-444444444444";
const scores = { works: 5, evidence: 4, problem: 3, pitch: 2 };

function post(body: unknown, origin = "https://www.passionseed.org") {
  return POST(
    new NextRequest("https://www.passionseed.org/api/hackathon/elemental/final-scores", {
      method: "POST",
      headers: { "Content-Type": "application/json", origin, cookie: "elemental_owner=session" },
      body: JSON.stringify(body && typeof body === "object" && !("scale" in body) ? { scale: 10, ...body } : body),
    }),
  );
}

beforeEach(() => {
  jest.clearAllMocks();
  (resolveScoringJudge as jest.Mock).mockResolvedValue({ kind: "judge", judge: { org: "river-lab", element: "water", judge: "org:river-lab", elements: ["water"] } });
  (loadScoresLock as jest.Mock).mockResolvedValue(null);
  (loadScoringTeams as jest.Mock).mockResolvedValue([
    { id: MINE, element: "water", handedIn: true, finalist: true },
    { id: NOT_HANDED_IN, element: "water", handedIn: false, finalist: true },
    { id: NOT_FINALIST, element: "water", handedIn: true, finalist: false },
  ]);
  (saveScore as jest.Mock).mockResolvedValue("2026-12-11T03:00:00Z");
});

describe("POST /api/hackathon/elemental/final-scores", () => {
  it("saves the score under the signed-in judge, whatever judge the body names", async () => {
    const res = await post({ teamId: MINE, scores, comment: "ok", judge: "org:other-org", entered_by: "x" });
    expect(res.status).toBe(200);
    expect(saveScore).toHaveBeenCalledWith({ teamId: MINE, scores, comment: "ok", judge: "org:river-lab", enteredBy: null });
    expect(loadScoringTeams).toHaveBeenCalledWith(["water"]);
  });

  it("refuses a team the judge does not score (another element)", async () => {
    expect((await post({ teamId: OTHER_ELEMENT, scores })).status).toBe(404);
    expect(saveScore).not.toHaveBeenCalled();
  });

  it("refuses a team that is not a finalist, even when it handed in", async () => {
    expect((await post({ teamId: NOT_FINALIST, scores })).status).toBe(404);
    expect(saveScore).not.toHaveBeenCalled();
  });

  it("refuses every team while no finalist is marked", async () => {
    (loadScoringTeams as jest.Mock).mockResolvedValue([{ id: MINE, element: "water", handedIn: true, finalist: false }]);
    expect((await post({ teamId: MINE, scores })).status).toBe(404);
    expect(saveScore).not.toHaveBeenCalled();
  });

  it("accepts a finalist that has not handed in yet", async () => {
    expect((await post({ teamId: NOT_HANDED_IN, scores })).status).toBe(200);
    expect(saveScore).toHaveBeenCalledWith(expect.objectContaining({ teamId: NOT_HANDED_IN, judge: "org:river-lab" }));
  });

  it("refuses every write once staff lock judging", async () => {
    (loadScoresLock as jest.Mock).mockResolvedValue("2026-12-11T12:00:00Z");
    expect((await post({ teamId: MINE, scores })).status).toBe(423);
    expect(saveScore).not.toHaveBeenCalled();
  });

  it("reports the database's lock when it lands between the check and the save", async () => {
    (saveScore as jest.Mock).mockRejectedValue(new FinalScoresLockedError());
    expect((await post({ teamId: MINE, scores })).status).toBe(423);
  });

  it("refuses signed-out callers, non-judges, bad scores and other sites", async () => {
    (resolveScoringJudge as jest.Mock).mockResolvedValueOnce({ kind: "signed-out" });
    expect((await post({ teamId: MINE, scores })).status).toBe(401);
    (resolveScoringJudge as jest.Mock).mockResolvedValueOnce({ kind: "not-judge", org: "mentor-only" });
    expect((await post({ teamId: MINE, scores })).status).toBe(403);
    expect((await post({ teamId: MINE, scores: { ...scores, pitch: 0 } })).status).toBe(400);
    expect((await post({ teamId: MINE, scores }, "https://evil.example")).status).toBe(403);
    expect(saveScore).not.toHaveBeenCalled();
  });

  it("refuses a page opened before the scale became 1 to 10", async () => {
    expect((await post({ teamId: MINE, scores, scale: undefined })).status).toBe(409);
    expect((await post({ teamId: MINE, scores, scale: 5 })).status).toBe(409);
    expect(saveScore).not.toHaveBeenCalled();
  });

  it("passes the signed owner link from the body to the identity check, never a judge name", async () => {
    await post({ teamId: MINE, scores, link: { o: "river-lab", el: "water", s: "sig" } });
    expect(resolveScoringJudge).toHaveBeenCalledWith({ session: "session", link: { o: "river-lab", el: "water", s: "sig" } });
  });
});
