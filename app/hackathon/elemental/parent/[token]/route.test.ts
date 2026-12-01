/** @jest-environment node */

import { NextRequest } from "next/server";

import { PARENT_COOKIE, PARENT_PAGE_PATH } from "@/lib/hackathon/elemental/parent-session";

import { GET } from "./route";

const TOKEN = "Abc_def-0123456789abcdefghijklmnopqrstuvwxy";

async function open(token: string) {
  const req = new NextRequest(`https://passionseed.org/hackathon/elemental/parent/${token}`);
  return GET(req, { params: Promise.resolve({ token }) });
}

describe("GET /hackathon/elemental/parent/[token]", () => {
  it("trades the token for a short-lived httpOnly cookie and redirects to a URL without it", async () => {
    const res = await open(TOKEN);
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe(PARENT_PAGE_PATH);
    expect(res.headers.get("location")).not.toContain(TOKEN);
    expect(res.headers.get("referrer-policy")).toBe("no-referrer");
    expect(res.headers.get("cache-control")).toBe("no-store");
    const cookie = res.headers.get("set-cookie") ?? "";
    expect(cookie).toContain(`${PARENT_COOKIE}=${TOKEN}`);
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=lax/i);
    expect(cookie).toContain(`Path=${PARENT_PAGE_PATH}`);
    expect(cookie).toContain("Max-Age=3600");
  });

  it("clears any older cookie for a malformed link, and still lands on the clean page", async () => {
    const res = await open("not-a-token");
    expect(res.headers.get("location")).toBe(PARENT_PAGE_PATH);
    const cookie = res.headers.get("set-cookie") ?? "";
    expect(cookie).toContain(`${PARENT_COOKIE}=;`);
    expect(cookie).toContain("Max-Age=0");
  });
});
