/** @jest-environment node */

import { POST } from "./route";
import { profileFacts } from "@/lib/profile/profileFacts";
import { createClient } from "@/utils/supabase/server";

jest.mock("@/utils/supabase/server", () => ({ createClient: jest.fn() }));
jest.mock("@/lib/profile/profileFacts", () => ({ profileFacts: jest.fn() }));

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

function signedInAs(user: { id: string; is_anonymous?: boolean } | null) {
  const read = jest.mocked(profileFacts).mockReset();
  read.mockImplementation(async (ids) => ({ data: rows.filter((row) => ids.includes(row.id)), error: null }));
  jest.mocked(createClient).mockResolvedValue({
    auth: { getUser: async () => ({ data: { user }, error: null }) },
  } as never);
  return read;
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

it("lets a guest look up only themselves", async () => {
  const read = signedInAs({ id: ME, is_anonymous: true });
  await post({ ids: [ME, PEER] });
  expect(read).toHaveBeenCalledWith([ME]);
});

it("refuses signed-out visitors without reading profiles", async () => {
  const read = signedInAs(null);
  expect((await post({ ids: [PEER] })).status).toBe(401);
  expect(read).not.toHaveBeenCalled();
});

it.each([[{}], [{ ids: ["not-an-id"] }], [{ ids: Array(101).fill(PEER) }]])(
  "rejects bad input %#",
  async (body) => {
    const read = signedInAs({ id: ME });
    expect((await post(body)).status).toBe(400);
    expect(read).not.toHaveBeenCalled();
  },
);
