import { render, screen, waitFor } from "@testing-library/react";

import { TOSAcceptanceModal } from "./TOSAcceptanceModal";

let mockPath = "/";
const mockGetUser = jest.fn();
jest.mock("next/navigation", () => ({ usePathname: () => mockPath }));
jest.mock("@/utils/supabase/client", () => ({
  createClient: () => ({
    auth: { getUser: mockGetUser },
    from: () => ({ select: () => ({ eq: () => ({ single: async () => ({ data: { tos_accepted_at: null }, error: null }) }) }) }),
  }),
}));

beforeEach(() => mockGetUser.mockReset().mockResolvedValue({ data: { user: { id: "user-1" } } }));

it("asks someone who has not accepted the terms", async () => {
  mockPath = "/communities";
  render(<TOSAcceptanceModal />);
  await waitFor(() => expect(screen.getByRole("dialog")).toBeInTheDocument());
});

it.each(["/shift", "/shift-high", "/shift-high/team", "/shift-high/team/join/abc", "/shift-high/map"])("stays away from %s", async (path) => {
  mockPath = path;
  render(<TOSAcceptanceModal />);
  await new Promise((done) => setTimeout(done, 20));
  expect(mockGetUser).not.toHaveBeenCalled();
  expect(screen.queryByRole("dialog")).toBeNull();
});
