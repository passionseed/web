import { buildContentSecurityPolicy, CSP_DIRECTIVES } from "@/lib/security/csp.mjs";

describe("csp policy", () => {
  it("denies framing and asks browsers for no reports", () => {
    const policy = buildContentSecurityPolicy();
    expect(policy).toContain("frame-ancestors 'none'");
    expect(policy).toContain("object-src 'none'");
    expect(policy).not.toContain("report-");
  });

  it("allows Supabase over https and websockets", () => {
    expect(CSP_DIRECTIVES["connect-src"]).toEqual(
      expect.arrayContaining(["https://*.supabase.co", "wss://*.supabase.co"]),
    );
  });

  it("allows Excalidraw's fonts", () => {
    expect(CSP_DIRECTIVES["font-src"]).toContain("https://esm.sh");
  });
});
