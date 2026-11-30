/** @jest-environment node */
import { NextRequest } from "next/server";

import { POST } from "./route";
import { maskUrl, parseViolations } from "@/lib/security/csp-report";
import { buildContentSecurityPolicy, CSP_DIRECTIVES } from "@/lib/security/csp.mjs";

const post = (body: string, headers: Record<string, string> = {}) =>
  POST(
    new NextRequest("https://example.invalid/api/csp-report", {
      method: "POST",
      body,
      headers: { "content-type": "application/csp-report", ...headers },
    }),
  );

let warn: jest.SpyInstance;
beforeEach(() => {
  warn = jest.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => warn.mockRestore());

describe("csp policy", () => {
  it("is report-only friendly: reports to our endpoint and denies framing", () => {
    const policy = buildContentSecurityPolicy();
    expect(policy).toContain("report-uri /api/csp-report");
    expect(policy).toContain("frame-ancestors 'none'");
    expect(policy).toContain("object-src 'none'");
  });

  it("allows Supabase over https and websockets", () => {
    expect(CSP_DIRECTIVES["connect-src"]).toEqual(
      expect.arrayContaining(["https://*.supabase.co", "wss://*.supabase.co"]),
    );
  });
});

describe("maskUrl", () => {
  it("drops the query and masks token-like path segments", () => {
    expect(maskUrl("https://passionseed.org/hackathon/join/abcdefghijklmnop1234?x=1")).toBe(
      "https://passionseed.org/hackathon/join/:x",
    );
  });

  it("keeps keywords such as inline and eval", () => {
    expect(maskUrl("inline")).toBe("inline");
  });
});

describe("POST /api/csp-report", () => {
  it("logs one masked line per legacy report", async () => {
    const response = await post(
      JSON.stringify({
        "csp-report": {
          "document-uri": "https://passionseed.org/hackathon/elemental/pay/0123456789abcdef0123",
          "effective-directive": "connect-src",
          "blocked-uri": "https://tracker.example/collect?id=1",
        },
      }),
    );
    expect(response.status).toBe(204);
    expect(warn).toHaveBeenCalledTimes(1);
    const line = warn.mock.calls[0][0] as string;
    expect(line).toContain("connect-src");
    expect(line).toContain("blocked=https://tracker.example/collect");
    expect(line).not.toContain("0123456789abcdef0123");
    expect(line).not.toContain("id=1");
  });

  it("handles the Reporting API array format and caps the count", () => {
    const reports = Array.from({ length: 20 }, () => ({
      type: "csp-violation",
      body: { effectiveDirective: "img-src", blockedURL: "https://img.example/a.png", documentURL: "https://passionseed.org/" },
    }));
    expect(parseViolations(reports)).toHaveLength(5);
  });

  it("refuses oversized bodies", async () => {
    const response = await post("x", { "content-length": String(64 * 1024) });
    expect(response.status).toBe(413);
    expect(warn).not.toHaveBeenCalled();
  });

  it("rejects bodies that are not JSON", async () => {
    const response = await post("not json");
    expect(response.status).toBe(400);
  });
});

describe("known third parties", () => {
  it("allows the analytics beacon and the SHIFT pixel scripts", () => {
    expect(CSP_DIRECTIVES["script-src"]).toEqual(
      expect.arrayContaining(["https://static.cloudflareinsights.com", "https://connect.facebook.net"]),
    );
  });
});
