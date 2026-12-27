/** @jest-environment node */

import { renderToStaticMarkup } from "react-dom/server";

import type { TeamEvidence } from "@/lib/hackathon/elemental/team-evidence";

import TeamBoardsPage from "./page";

const mockGetUser = jest.fn();
jest.mock("@/utils/supabase/server", () => ({ createClient: async () => ({ auth: { getUser: () => mockGetUser() } }) }));

const mockAccess = jest.fn();
jest.mock("@/lib/supabase/elemental-mentor-access", () => ({ checkMentorAccess: (...args: unknown[]) => mockAccess(...args) }));

const mockLoad = jest.fn();
jest.mock("@/lib/supabase/elemental-team-evidence", () => ({ loadTeamEvidence: (opts: unknown) => mockLoad(opts) }));

jest.mock("@/components/hackathon/elemental/team-evidence/SignOutToDiscord", () => ({ SignOutToDiscord: () => null }));

const team: TeamEvidence = {
  plot: "water-03",
  element: "water",
  label: "Rainmakers",
  named: true,
  blocks: [{ zone: "target", count: 1, notes: [{ text: "แม่ค้าในตลาด", updated: null }], more: 0, held: 0, updated: null }],
  textShown: true,
  filled: 1,
  testers: [],
  testerCount: 0,
  lastEdited: null,
  boardHref: "/whiteboard/board-1",
};

const render = async (params: Record<string, string> = {}) =>
  renderToStaticMarkup(await TeamBoardsPage({ searchParams: Promise.resolve(params) }));

beforeEach(() => {
  mockGetUser.mockResolvedValue({ data: { user: { id: "u1" } } });
  mockLoad.mockReset();
  mockLoad.mockResolvedValue({ status: "ok", element: "water", teams: [team], counts: { water: 1, earth: 0, air: 0, fire: 0, aether: 0 } });
});

describe("the mentors' team boards page", () => {
  it("refuses anyone who isn't a mentor or staff, and never loads a team", async () => {
    for (const reason of ["signed_out", "no_discord", "not_member", "no_role", "unavailable"]) {
      mockAccess.mockResolvedValue({ ok: false, reason });
      const html = await render();
      expect(html).not.toContain("Rainmakers");
    }
    expect(mockLoad).not.toHaveBeenCalled();
  });

  it("shows a signed-out visitor the Discord sign-in", async () => {
    mockAccess.mockResolvedValue({ ok: false, reason: "signed_out" });
    expect(await render()).toContain(`/login?next=${encodeURIComponent("/hackathon/elemental/team-boards")}`);
  });

  it("shows a mentor the chosen element's teams, with the board link", async () => {
    mockAccess.mockResolvedValue({ ok: true, via: "discord" });
    const html = await render({ el: "fire" });
    expect(mockLoad).toHaveBeenCalledWith({ edition: "elemental-2026", element: "fire", audience: "mentor" });
    expect(html).toContain("Rainmakers");
    expect(html).toContain("แม่ค้าในตลาด");
    expect(html).toContain("/whiteboard/board-1");
  });

  it("falls back to the first element for a missing or unknown one", async () => {
    mockAccess.mockResolvedValue({ ok: true, via: "admin" });
    await render({ el: "lava" });
    expect(mockLoad).toHaveBeenCalledWith(expect.objectContaining({ element: "water" }));
  });

  it("shows the staff menu only past the gate, with this page marked current", async () => {
    mockAccess.mockResolvedValue({ ok: false, reason: "no_role" });
    expect(await render()).not.toContain("/hackathon/mentor/dashboard");

    mockAccess.mockResolvedValue({ ok: true, via: "discord" });
    const html = await render();
    expect(html).toContain('href="/hackathon/mentor/dashboard"');
    expect(html).toContain('href="/hackathon/elemental/teams"');
    expect(html).toMatch(/<span aria-current="page"[^>]*>บอร์ดของทุกทีม<\/span>/);
  });
});
