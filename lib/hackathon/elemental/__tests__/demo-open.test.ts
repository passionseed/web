import { payDemoOpen } from "@/lib/hackathon/elemental/demo-open";

describe("payDemoOpen", () => {
  it("opens in local dev and on a Vercel preview", () => {
    expect(payDemoOpen({ NODE_ENV: "development" })).toBe(true);
    expect(payDemoOpen({ NODE_ENV: "production", VERCEL_ENV: "preview" })).toBe(true);
  });

  it("opens on a CSII preview, served from a Tailscale origin", () => {
    expect(payDemoOpen({ NODE_ENV: "production", NEXT_PUBLIC_SITE_URL: "https://preview-host.example-tailnet.ts.net:20456" })).toBe(true);
  });

  it("stays closed on production", () => {
    expect(payDemoOpen({ NODE_ENV: "production", VERCEL_ENV: "production", NEXT_PUBLIC_SITE_URL: "https://www.passionseed.org" })).toBe(false);
    expect(payDemoOpen({ NODE_ENV: "production" })).toBe(false);
    expect(payDemoOpen({ NODE_ENV: "production", NEXT_PUBLIC_SITE_URL: "https://ts.net.passionseed.org" })).toBe(false);
    expect(payDemoOpen({ NODE_ENV: "production", NEXT_PUBLIC_SITE_URL: "https://evil.ts.net.example.com" })).toBe(false);
  });
});
