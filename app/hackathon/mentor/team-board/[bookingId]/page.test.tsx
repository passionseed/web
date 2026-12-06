/** @jest-environment node */

import { renderToStaticMarkup } from "react-dom/server";

import type { TeamEvidence } from "@/lib/hackathon/elemental/team-evidence";

import MentorTeamBoardPage from "./page";

let cookie: string | undefined = "tok";
jest.mock("next/headers", () => ({ cookies: async () => ({ get: () => (cookie ? { value: cookie } : undefined) }) }));
jest.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`redirect:${to}`);
  },
}));

const mockMentor = jest.fn();
jest.mock("@/lib/hackathon/mentor-db", () => ({ MENTOR_SESSION_COOKIE: "hackathon_mentor_token", getMentorBySessionToken: (t: string) => mockMentor(t) }));
jest.mock("@/lib/supabase/elemental", () => ({ ELEMENTAL_EVENT_EDITION: "elemental-2026" }));

const mockBooked = jest.fn();
jest.mock("@/lib/supabase/elemental-mentor-board", () => ({ bookedTeamId: (...a: unknown[]) => mockBooked(...a) }));

const mockLoad = jest.fn();
jest.mock("@/lib/supabase/elemental-team-evidence", () => ({ loadOneTeamEvidence: (o: unknown) => mockLoad(o) }));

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
  boardHref: null,
};

const render = async (bookingId = "b1") => renderToStaticMarkup(await MentorTeamBoardPage({ params: Promise.resolve({ bookingId }) }));

beforeEach(() => {
  cookie = "tok";
  mockMentor.mockReset().mockResolvedValue({ id: "m1" });
  mockBooked.mockReset().mockResolvedValue("team-1");
  mockLoad.mockReset().mockResolvedValue({ status: "ok", team, element: "water" });
});

describe("a mentor's view of a team that booked them", () => {
  it("sends anyone without a mentor login to the mentor login, and loads nothing", async () => {
    cookie = undefined;
    await expect(render()).rejects.toThrow("redirect:/hackathon/mentor/login");
    cookie = "stale";
    mockMentor.mockResolvedValue(null);
    await expect(render()).rejects.toThrow("redirect:/hackathon/mentor/login");
    expect(mockBooked).not.toHaveBeenCalled();
    expect(mockLoad).not.toHaveBeenCalled();
  });

  it("a booking that is not this mentor's (or was cancelled) shows no team and loads none", async () => {
    mockBooked.mockResolvedValue(null);
    const html = await render("someone-elses");
    expect(mockBooked).toHaveBeenCalledWith("m1", "someone-elses");
    expect(html).toContain("ไม่พบบอร์ดของนัดนี้");
    expect(html).not.toContain("Rainmakers");
    expect(mockLoad).not.toHaveBeenCalled();
  });

  it("shows the booked team's notes, read as a booked mentor, with no link to the live board", async () => {
    const html = await render();
    expect(mockLoad).toHaveBeenCalledWith(expect.objectContaining({ teamId: "team-1", audience: "booked_mentor" }));
    expect(html).toContain("Rainmakers");
    expect(html).not.toContain("/whiteboard/");
  });
});
