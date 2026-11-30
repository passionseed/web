/** @jest-environment node */
import { NextRequest } from "next/server";

import { loadOwnerConfirm } from "@/lib/hackathon/elemental/owner-confirm-store";
import { MentorEmailInUseError, ensureOwnerMentor, saveOwnerMentorCells } from "@/lib/hackathon/elemental/owner-mentor-store";
import { pingOwnerChannel } from "@/lib/hackathon/elemental/owner-ping";
import { loadOwnerOrgMeta } from "@/lib/hackathon/elemental/owner-register-store";

import { POST } from "./route";

jest.mock("@/lib/security/request-origin", () => ({ isTrustedAdminRequest: () => true }));
jest.mock("@/lib/expert-interview/rate-limiter", () => ({ checkRateLimit: async () => ({ allowed: true }) }));
jest.mock("@/lib/hackathon/elemental/owner-session", () => ({
  OWNER_SESSION_COOKIE: "elemental_owner",
  readOwnerToken: () => ({ org: "test-org-ab12", element: "water" }),
}));
jest.mock("@/lib/hackathon/elemental/owner-admin-link", () => ({ ownerAdminUrl: () => "https://admin.test/owners" }));
jest.mock("@/lib/hackathon/elemental/owner-confirm-store", () => ({ loadOwnerConfirm: jest.fn() }));
jest.mock("@/lib/hackathon/elemental/owner-register-store", () => ({ loadOwnerOrgMeta: jest.fn() }));
jest.mock("@/lib/hackathon/elemental/owner-ping", () => ({ pingOwnerChannel: jest.fn() }));
jest.mock("@/lib/hackathon/elemental/owner-mentor-store", () => {
  class MentorEmailInUseError extends Error {}
  return { MentorEmailInUseError, ensureOwnerMentor: jest.fn(), saveOwnerMentorCells: jest.fn() };
});

const PROFILE = { id: "11111111-1111-4111-8111-111111111111", is_approved: false };

function save(cells: string[] = ["2026-12-06T09"]) {
  return POST(
    new NextRequest("https://www.passionseed.org/api/hackathon/elemental/owner-mentor", {
      method: "POST",
      headers: { "Content-Type": "application/json", cookie: "elemental_owner=session-token" },
      body: JSON.stringify({ cells }),
    })
  );
}

describe("POST /api/hackathon/elemental/owner-mentor", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (loadOwnerConfirm as jest.Mock).mockResolvedValue({
      email: "mentor@example.com",
      roles: { clip: false, judge: false, demoDay: false, mentor: true },
    });
    (loadOwnerOrgMeta as jest.Mock).mockResolvedValue({ source: "self" });
    (ensureOwnerMentor as jest.Mock).mockResolvedValue(PROFILE);
  });

  it("never treats the confirmation form's email as proven", async () => {
    const res = await save();

    expect(res.status).toBe(200);
    expect((ensureOwnerMentor as jest.Mock).mock.calls[0][2]).toEqual({ selfRegistered: true, emailVerified: false });
    expect(saveOwnerMentorCells).toHaveBeenCalledWith(PROFILE.id, ["2026-12-06T09"]);
  });

  it("saves no hours and asks the team when the email already has a mentor profile", async () => {
    (ensureOwnerMentor as jest.Mock).mockRejectedValue(new MentorEmailInUseError());

    const res = await save();

    expect(res.status).toBe(409);
    expect(saveOwnerMentorCells).not.toHaveBeenCalled();
    const ping = (pingOwnerChannel as jest.Mock).mock.calls[0][0] as string;
    expect(ping).toContain("**test-org-ab12** (water)");
    expect(ping).not.toContain("mentor@example.com");
  });
});
