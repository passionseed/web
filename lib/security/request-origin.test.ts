/** @jest-environment node */
import { isTrustedAdminRequest, requestOrigin } from "./request-origin";

function request(method: string, headers: Record<string, string> = {}) {
  return new Request("https://passionseed.org/api/admin/users/roles", { method, headers });
}

describe("admin mutation origin validation", () => {
  it.each(["GET", "HEAD", "OPTIONS"])("allows %s without origin", (method) => {
    expect(isTrustedAdminRequest(request(method))).toBe(true);
  });
  it.each(["POST", "PUT", "PATCH", "DELETE"])("requires a trusted origin for %s", (method) => {
    expect(isTrustedAdminRequest(request(method))).toBe(false);
    expect(isTrustedAdminRequest(request(method, { origin: "https://evil.invalid" }))).toBe(false);
    expect(isTrustedAdminRequest(request(method, { origin: "https://passionseed.org" }))).toBe(true);
  });
  it("uses referer only if origin is absent", () => {
    expect(isTrustedAdminRequest(request("POST", { referer: "https://passionseed.org/admin" }))).toBe(true);
    expect(isTrustedAdminRequest(request("POST", {
      origin: "null", referer: "https://passionseed.org/admin",
    }))).toBe(false);
  });
  it("rejects sibling domains, different ports, and malformed origins", () => {
    for (const origin of ["https://other.passionseed.org", "https://passionseed.org:444", "invalid"]) {
      expect(isTrustedAdminRequest(request("POST", { origin }))).toBe(false);
    }
  });

  describe("behind a proxy that forwards the host", () => {
    // Next's standalone server on CSII reports its listen address as request.url.
    function proxied(headers: Record<string, string>) {
      return new Request("https://0.0.0.0:3000/api/admin/users/roles", {
        method: "POST",
        headers: { "x-forwarded-host": "pr-725.passionseed.org", "x-forwarded-proto": "https", ...headers },
      });
    }
    it("trusts the forwarded origin, not the listen address", () => {
      expect(isTrustedAdminRequest(proxied({ origin: "https://pr-725.passionseed.org" }))).toBe(true);
      expect(isTrustedAdminRequest(proxied({ origin: "https://0.0.0.0:3000" }))).toBe(false);
      expect(isTrustedAdminRequest(proxied({ origin: "https://pr-726.passionseed.org" }))).toBe(false);
      expect(isTrustedAdminRequest(proxied({ origin: "http://pr-725.passionseed.org" }))).toBe(false);
    });
    it("takes the first of several forwarded values and ignores an odd protocol", () => {
      expect(requestOrigin(proxied({
        "x-forwarded-host": "staging.passionseed.org, internal:3000", "x-forwarded-proto": "https,http",
      }))).toBe("https://staging.passionseed.org");
      expect(requestOrigin(proxied({ "x-forwarded-proto": "javascript" }))).toBe("https://pr-725.passionseed.org");
    });
    it("falls back to request.url without a forwarded host", () => {
      expect(requestOrigin(request("POST"))).toBe("https://passionseed.org");
    });
  });
});
