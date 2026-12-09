/** @jest-environment node */

import { GET } from "./route";

const call = (token: string) => GET(new Request("http://x") as never, { params: Promise.resolve({ token }) });

describe("GET /hackathon/elemental/demo-day/test/<token>", () => {
  it("swaps the token for a private cookie on the form's path and opens the form", async () => {
    const res = await call("a".repeat(43));
    expect(res.status).toBe(303);
    expect(res.headers.get("Location")).toBe("/hackathon/elemental/demo-day");
    const cookie = res.headers.get("set-cookie") ?? "";
    expect(cookie).toContain("el_dd_test=" + "a".repeat(43));
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toContain("Path=/hackathon/elemental/demo-day");
  });

  it("clears the cookie for a malformed token", async () => {
    const res = await call("bad");
    expect(res.headers.get("set-cookie") ?? "").toMatch(/el_dd_test=;/);
  });
});
