/** @jest-environment node */
import { NextRequest } from "next/server";
import proxy from "./proxy";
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

it("does not crash on a link with Thai text pasted onto it", async () => {
  (updateSession as jest.Mock).mockImplementation(async (req: NextRequest) => {
    expect(req.headers.get("x-page-path")).toBe("/hackathon/join%20%E0%B8%88%E0%B8%9A");
    return new Response(null, { status: 200 });
  });
  const response = await proxy(new NextRequest("https://passionseed.org/hackathon/join%20%E0%B8%88%E0%B8%9A"));
  expect(response.status).toBe(200);
  expect(updateSession).toHaveBeenCalled();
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
