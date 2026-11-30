/** @jest-environment node */
import { NextRequest } from "next/server";

import { ensureOwnerMentor } from "@/lib/hackathon/elemental/owner-mentor-store";
import { completeRegistration } from "@/lib/hackathon/elemental/owner-register-store";

import { GET } from "./route";

jest.mock("@/lib/hackathon/elemental/owner-session", () => ({ readRegisterToken: () => "pending-id" }));
jest.mock("@/lib/hackathon/elemental/owner-session-cookie", () => ({ setOwnerSessionCookie: (res: Response) => res }));
jest.mock("@/lib/hackathon/elemental/owner-admin-link", () => ({ ownerAdminUrl: () => "https://admin.test/owners" }));
jest.mock("@/lib/hackathon/elemental/owner-ping", () => ({ pingOwnerChannel: jest.fn() }));
jest.mock("@/lib/hackathon/elemental/owner-register", () => ({ ownerRegisteredMessage: () => "registered" }));
jest.mock("@/lib/hackathon/elemental/owner-mentor-store", () => ({ ensureOwnerMentor: jest.fn() }));
jest.mock("@/lib/hackathon/elemental/owner-register-store", () => ({
  loadPendingRegistration: async () => ({ id: "pending-id" }),
  completeRegistration: jest.fn(),
}));

const who = { org: "test-org-ab12", element: null };

describe("GET /hackathon/elemental/owner/register", () => {
  it("links a mentor profile by email only here, where opening the emailed link proved the email", async () => {
    (completeRegistration as jest.Mock).mockResolvedValue({
      created: true,
      who,
      meta: { name: "Test Org", element: null },
      record: { email: "mentor@example.com", roles: { clip: false, judge: false, demoDay: false, mentor: true } },
    });
    (ensureOwnerMentor as jest.Mock).mockResolvedValue({ id: "11111111-1111-4111-8111-111111111111" });

    const res = await GET(new NextRequest("https://www.passionseed.org/hackathon/elemental/owner/register?t=token"));

    expect(res.status).toBe(303);
    expect(new URL(res.headers.get("location")!).searchParams.get("welcome")).toBe("1");
    expect((ensureOwnerMentor as jest.Mock).mock.calls[0][0]).toBe(who.org);
    expect((ensureOwnerMentor as jest.Mock).mock.calls[0][2]).toEqual({ selfRegistered: true, emailVerified: true });
  });
});
