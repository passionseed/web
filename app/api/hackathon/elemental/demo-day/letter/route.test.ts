/** @jest-environment node */

import { GET } from "./route";
import { GET as ADMIN } from "../../../../admin/hackathon/demo-day/letter/[memberId]/route";

jest.mock("server-only", () => ({}));

let mockUser: { id: string } | null = null;
let mockRoles: { role: string }[] = [];
jest.mock("@/utils/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: mockUser }, error: null }) },
    from: () => {
      const q = { select: () => q, eq: () => q, limit: async () => ({ data: mockRoles }) };
      return q;
    },
  }),
}));
const mockStudent = jest.fn(async () => ({ memberId: "11111111-1111-4111-8111-111111111111" }) as { memberId: string } | null);
jest.mock("@/lib/supabase/elemental-demo-day-rsvp", () => ({ findInvitedStudent: () => mockStudent() }));
const mockReady = jest.fn(async () => ({ signerName: "x", hasSignature: true }));
const mockPdf = jest.fn(async (_id: string) => Buffer.from("%PDF-1.7 test") as Buffer | null);
jest.mock("@/lib/supabase/elemental-demo-day-letters", () => ({
  loadLetterSettings: () => mockReady(),
  letterPdfForMember: (id: string) => mockPdf(id),
}));

const MEMBER = "22222222-2222-4222-8222-222222222222";
beforeEach(() => {
  jest.clearAllMocks();
  mockUser = null;
  mockRoles = [];
});

describe("GET /api/hackathon/elemental/demo-day/letter (the student's own)", () => {
  it("needs a signed-in invited student", async () => {
    expect((await GET()).status).toBe(401);
    mockUser = { id: "u1" };
    mockStudent.mockResolvedValueOnce(null);
    expect((await GET()).status).toBe(403);
  });

  it("gives the student only their own letter, once it is signed", async () => {
    mockUser = { id: "u1" };
    const res = await GET();
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toBe("application/pdf");
    expect(mockPdf).toHaveBeenCalledWith("11111111-1111-4111-8111-111111111111");
    mockReady.mockResolvedValueOnce({ signerName: "x", hasSignature: false });
    expect((await GET()).status).toBe(404);
  });
});

describe("GET /api/admin/hackathon/demo-day/letter/[memberId]", () => {
  const admin = (id = MEMBER) => ADMIN(new Request("http://x") as never, { params: Promise.resolve({ memberId: id }) });
  it("refuses a non-admin", async () => {
    mockUser = { id: "u1" };
    expect((await admin()).status).toBe(401);
    expect(mockPdf).not.toHaveBeenCalled();
  });

  it("gives an admin any student's letter, signed or not, to send themselves", async () => {
    mockUser = { id: "u1" };
    mockRoles = [{ role: "admin" }];
    const res = await admin();
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Disposition")).toContain("attachment");
    expect((await admin("bad")).status).toBe(400);
  });
});
