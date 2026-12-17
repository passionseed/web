jest.mock("server-only", () => ({}));
jest.mock("@/lib/supabase/hackathon-event-registrations", () => ({
  homePayTokenFor: jest.fn(),
  getRegistrationByToken: jest.fn(),
}));
jest.mock("@/lib/supabase/elemental-team-element", () => ({ loadIslandTeam: jest.fn() }));
jest.mock("@/lib/supabase/elemental-boards", () => ({ loadOwnTeamBoardHref: jest.fn() }));
jest.mock("@/lib/supabase/elemental", () => ({ ELEMENTAL_EVENT_EDITION: "elemental-2026" }));

import type { User } from "@supabase/supabase-js";

import { loadOwnTeamBoardHref } from "@/lib/supabase/elemental-boards";
import { loadIslandTeam } from "@/lib/supabase/elemental-team-element";
import { getRegistrationByToken, homePayTokenFor } from "@/lib/supabase/hackathon-event-registrations";

import { loadIslandViewer } from "../island-viewer";

const token = homePayTokenFor as jest.Mock;
const registration = getRegistrationByToken as jest.Mock;
const team = loadIslandTeam as jest.Mock;
const board = loadOwnTeamBoardHref as jest.Mock;

const user = { id: "user-1", app_metadata: {}, user_metadata: {}, identities: [] } as unknown as User;
const EVENT = "elemental-2026";
const SECRET = "elemental_teams: XX000 relation detail that must stay out of logs";

let errors: jest.SpyInstance;

beforeEach(() => {
  jest.clearAllMocks();
  errors = jest.spyOn(console, "error").mockImplementation(() => {});
  token.mockResolvedValue("tok");
  registration.mockResolvedValue({ status: "paid", team: { id: "team-1" } });
  team.mockResolvedValue({ id: "el-1", element: "fire", slot: 12, status: "active", handedIn: false });
  board.mockResolvedValue("/whiteboard/board-1?focus=frame-1");
});

afterEach(() => errors.mockRestore());

describe("loadIslandViewer", () => {
  it("returns the student's own slot and board link", async () => {
    await expect(loadIslandViewer(user, EVENT)).resolves.toEqual({ slot: 12, boardHref: "/whiteboard/board-1?focus=frame-1" });
    expect(board).toHaveBeenCalledWith("user-1", EVENT);
  });

  it("is null when signed out, without reading anything", async () => {
    await expect(loadIslandViewer(null, EVENT)).resolves.toBeNull();
    expect(token).not.toHaveBeenCalled();
  });

  it("is null on the rehearsal edition, without reading anything", async () => {
    await expect(loadIslandViewer(user, "elemental-dryrun")).resolves.toBeNull();
    expect(token).not.toHaveBeenCalled();
  });

  it("is null with no sign-up", async () => {
    token.mockResolvedValue(null);
    await expect(loadIslandViewer(user, EVENT)).resolves.toBeNull();
    expect(registration).not.toHaveBeenCalled();
  });

  it.each(["pending", "cancelled", "refunded"])("is null for a %s sign-up", async (status) => {
    registration.mockResolvedValue({ status, team: { id: "team-1" } });
    await expect(loadIslandViewer(user, EVENT)).resolves.toBeNull();
    expect(team).not.toHaveBeenCalled();
  });

  it("is null for a paid sign-up with no team", async () => {
    registration.mockResolvedValue({ status: "paid", team: null });
    await expect(loadIslandViewer(user, EVENT)).resolves.toBeNull();
    expect(team).not.toHaveBeenCalled();
  });

  it("is null when the team is not live on the island", async () => {
    team.mockResolvedValue(null);
    await expect(loadIslandViewer(user, EVENT)).resolves.toBeNull();
  });

  it("keeps the slot when the board link is missing", async () => {
    board.mockResolvedValue(null);
    await expect(loadIslandViewer(user, EVENT)).resolves.toEqual({ slot: 12, boardHref: null });
  });

  it("is null on a failing read and logs a code only, never the error's message", async () => {
    team.mockRejectedValue(new Error(SECRET));
    await expect(loadIslandViewer(user, EVENT)).resolves.toBeNull();
    expect(errors).toHaveBeenCalledTimes(1);
    const line = String(errors.mock.calls[0].join(" "));
    expect(line).toBe("[elemental-island] viewer read failed: unknown");
    expect(line).not.toContain("XX000");

    errors.mockClear();
    registration.mockRejectedValue(Object.assign(new Error(SECRET), { code: "PGRST116" }));
    await expect(loadIslandViewer(user, EVENT)).resolves.toBeNull();
    expect(String(errors.mock.calls[0].join(" "))).toBe("[elemental-island] viewer read failed: PGRST116");
  });
});
