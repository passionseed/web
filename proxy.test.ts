/** @jest-environment node */
import { NextRequest } from "next/server";
import { unstable_doesMiddlewareMatch } from "next/experimental/testing/server";
import proxy, { config } from "./proxy";
import { headerSafePath, updateSession } from "@/utils/supabase/proxy";

jest.mock("@/utils/supabase/proxy", () => ({
  ...jest.requireActual("@/utils/supabase/proxy"),
  updateSession: jest.fn(),
}));
jest.mock("@/lib/og/linkPreviewBots", () => ({ adminPreviewPath: () => null }));

it("blocks a cross-origin admin write before it reaches a route handler", async () => {
  const response = await proxy(new NextRequest("https://passionseed.org/api/admin/users/roles", {
    method: "POST", headers: { origin: "https://evil.invalid" },
  }));
  expect(response.status).toBe(403);
  expect(updateSession).not.toHaveBeenCalled();
});

it("allows same-origin admin writes to reach their own authorization checks", async () => {
  const response = await proxy(new NextRequest("https://passionseed.org/api/admin/users/roles", {
    method: "POST", headers: { origin: "https://passionseed.org" },
  }));
  expect(response.headers.get("x-middleware-next")).toBe("1");
});

it("does not apply the admin origin requirement to signed webhooks", async () => {
  const response = await proxy(new NextRequest("https://passionseed.org/api/meta/webhook", { method: "POST" }));
  expect(response.headers.get("x-middleware-next")).toBe("1");
});

it.each([
  ["/hackathon/join%20%E0%B8%88%E0%B8%9A?utm_source=line&src=ig", "/hackathon/join?utm_source=line&src=ig"],
  ["/radar/%E0%B8%9C", "/radar"],
  ["/faculty-radar/cs/%E0%B8%9C%E0%B8%B9%E0%B9%89", "/faculty-radar/cs"],
])("sends %s, a link with Thai text stuck to it, to %s", async (pasted, page) => {
  const response = await proxy(new NextRequest(`https://passionseed.org${pasted}`));
  expect(response.status).toBe(307);
  expect(response.headers.get("location")).toBe(`https://passionseed.org${page}`);
  expect(updateSession).not.toHaveBeenCalled();
});

it("serves any other Thai address instead of crashing on it", async () => {
  (updateSession as jest.Mock).mockImplementation(async (req: NextRequest) => {
    expect(req.headers.get("x-page-path")).toBe("/communities/%E0%B8%9C");
    return new Response(null, { status: 200 });
  });
  const response = await proxy(new NextRequest("https://passionseed.org/communities/%E0%B8%9C"));
  expect(response.status).toBe(200);
  expect(updateSession).toHaveBeenCalled();
});

describe("matcher", () => {
  const runs = (url: string) => unstable_doesMiddlewareMatch({ config, url });

  it.each([
    "/api/admin/users/roles",
    "/api/admin/files/photo.png",
    "/api/%61dmin/search",
    "/api/studio/radar-voice",
    "/api/tcas/programs",
    "/api/hero-galaxy",
    "/api/spotify/search",
    "/hackathon/elemental",
    "/whiteboard/abc",
    "/",
  ])("runs on %s", (path) => expect(runs(path)).toBe(true));

  it.each([
    "/api/whiteboards/abc",
    "/api/whiteboards/abc/elements",
    "/api/hackathon/elemental/lobby",
    "/manifest.json",
  ])("skips %s", (path) => expect(runs(path)).toBe(false));
});

describe("headerSafePath", () => {
  it("leaves plain paths alone", () => {
    expect(headerSafePath("/hackathon/gallery")).toBe("/hackathon/gallery");
  });
  it("escapes Thai", () => {
    expect(headerSafePath("/radar/ผู้")).toBe("/radar/%E0%B8%9C%E0%B8%B9%E0%B9%89");
  });
  it("falls back to / for a broken string", () => {
    expect(headerSafePath("/\uD800")).toBe("/");
  });
});
