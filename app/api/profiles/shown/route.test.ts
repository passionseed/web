/** @jest-environment node */

import { POST } from "./route";
import { createClient } from "@/utils/supabase/server";

jest.mock("@/utils/supabase/server", () => ({ createClient: jest.fn() }));

const ME = "11111111-1111-4111-8111-111111111111";
const PEER = "22222222-2222-4222-8222-222222222222";

const rows = [ME, PEER].map((id, i) => ({
  id,
  username: `madeup.mail${i}`,
  email: `madeup.mail${i}@example.com`,
  is_onboarded: false,
  full_name: null,
  avatar_url: null,
}));

function signedInAs(user: { id: string } | null) {
  const inFilter = jest.fn().mockResolvedValue({ data: rows, error: null });
  const from = jest.fn(() => ({ select: () => ({ in: inFilter }) }));
  jest.mocked(createClient).mockResolvedValue({
    auth: { getUser: async () => ({ data: { user }, error: null }) },
    from,
  } as never);
  return from;
}

const post = (body: unknown) =>
  POST(new Request("http://localhost/api/profiles/shown", {
    method: "POST",
    body: JSON.stringify(body),
  }));

it("hides a peer's generated username and sends no email, but keeps your own", async () => {
  signedInAs({ id: ME });
  const response = await post({ ids: [ME, PEER] });
  const text = await response.text();

  expect(response.status).toBe(200);
  expect(text).not.toContain("madeup.mail1");
  expect(text).not.toContain("@");
  expect(JSON.parse(text).profiles).toEqual([
    { id: ME, username: "madeup.mail0", shown_username: "madeup.mail0", full_name: null, avatar_url: null },
    { id: PEER, username: null, shown_username: "สมาชิก 222222", full_name: null, avatar_url: null },
  ]);
});

it("refuses signed-out visitors without reading profiles", async () => {
  const from = signedInAs(null);
  expect((await post({ ids: [PEER] })).status).toBe(401);
  expect(from).not.toHaveBeenCalled();
});

it.each([[{}], [{ ids: ["not-an-id"] }], [{ ids: Array(101).fill(PEER) }]])(
  "rejects bad input %#",
  async (body) => {
    const from = signedInAs({ id: ME });
    expect((await post(body)).status).toBe(400);
    expect(from).not.toHaveBeenCalled();
  },
);
