/** @jest-environment node */

import { GET } from "./route";
import { GET as SIGNATURE } from "../signature/[memberId]/route";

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

const mockCsv = jest.fn(async () => "﻿school,full_name_th,team,plot\nรร.ตัวอย่าง,ด.ญ.เอ,เมนิเฟส,fire-88\n");
const mockUrl = jest.fn(async (_id: string) => "https://signed.example/sig.png" as string | null);
jest.mock("@/lib/supabase/elemental-demo-day-rsvp", () => ({
  lettersCsv: () => mockCsv(),
  signatureSignedUrl: (id: string) => mockUrl(id),
}));

const MEMBER = "11111111-1111-4111-8111-111111111111";
const sig = (id = MEMBER) => SIGNATURE(new Request("http://x") as never, { params: Promise.resolve({ memberId: id }) });

beforeEach(() => {
  jest.clearAllMocks();
  mockUser = null;
  mockRoles = [];
});

describe("GET /api/admin/hackathon/demo-day/letters", () => {
  it("refuses a signed-out visitor and a non-admin, and never reads", async () => {
    expect((await GET()).status).toBe(401);
    mockUser = { id: "u1" };
    expect((await GET()).status).toBe(401);
    expect(mockCsv).not.toHaveBeenCalled();
  });

  it("gives an admin the letters CSV as a download", async () => {
    mockUser = { id: "u1" };
    mockRoles = [{ role: "admin" }];
    const res = await GET();
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toContain("text/csv");
    expect(res.headers.get("Content-Disposition")).toContain("attachment");
    expect(await res.text()).toContain("school,full_name_th,team,plot");
  });
});

describe("GET /api/admin/hackathon/demo-day/signature/[memberId]", () => {
  it("refuses a non-admin and never makes a link", async () => {
    mockUser = { id: "u1" };
    expect((await sig()).status).toBe(401);
    expect(mockUrl).not.toHaveBeenCalled();
  });

  it("sends an admin to a short-lived link to the signature", async () => {
    mockUser = { id: "u1" };
    mockRoles = [{ role: "admin" }];
    const res = await sig();
    expect(res.status).toBe(302);
    expect(res.headers.get("Location")).toBe("https://signed.example/sig.png");
    expect(res.headers.get("Cache-Control")).toBe("no-store");
  });

  it("answers 404 when there is no signature, and 400 for a bad id", async () => {
    mockUser = { id: "u1" };
    mockRoles = [{ role: "admin" }];
    mockUrl.mockResolvedValueOnce(null);
    expect((await sig()).status).toBe(404);
    expect((await sig("not-a-uuid")).status).toBe(400);
  });
});
