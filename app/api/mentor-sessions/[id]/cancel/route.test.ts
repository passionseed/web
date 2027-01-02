/** @jest-environment node */
import { POST } from "./route";
import { discordForMessage } from "@/lib/supabase/profile-contacts";

const mockUpdate = jest.fn();
let mockRows: Record<string, unknown> = {};
jest.mock("@/utils/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: { id: "student" } }, error: null }) },
    from: (table: string) => {
      const query = {
        select: () => query,
        eq: () => query,
        single: async () => ({ data: mockRows[table] ?? null, error: null }),
        update: (values: unknown) => {
          mockUpdate(values);
          return { eq: async () => ({ error: null }) };
        },
      };
      return query;
    },
  }),
}));
jest.mock("@/lib/supabase/profile-contacts", () => ({ discordForMessage: jest.fn(async () => null) }));

const cancel = () => POST(new Request("http://x/api"), { params: Promise.resolve({ id: "s" }) });

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(console, "log").mockImplementation(() => {});
  jest.spyOn(console, "error").mockImplementation(() => {});
  mockRows = {
    mentor_sessions: { id: "s", student_id: "student", mentor_id: "someone else", room_id: "r", status: "pending" },
    seed_rooms: { id: "r", join_code: "MADEUP", mentor_id: "room mentor" },
  };
});

it("tells the room's mentor", async () => {
  expect((await cancel()).status).toBe(200);
  expect(discordForMessage).toHaveBeenCalledWith("room mentor");
  expect(mockUpdate).toHaveBeenCalledWith(expect.objectContaining({ status: "cancelled" }));
});

it("cancels once, so the mentor hears once", async () => {
  mockRows.mentor_sessions = { ...(mockRows.mentor_sessions as object), status: "cancelled" };
  expect((await cancel()).status).toBe(409);
  expect(discordForMessage).not.toHaveBeenCalled();
});

it("is only for the student who booked", async () => {
  mockRows.mentor_sessions = { ...(mockRows.mentor_sessions as object), student_id: "other" };
  expect((await cancel()).status).toBe(403);
});
