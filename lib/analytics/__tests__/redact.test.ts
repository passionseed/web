import { redactAnalyticsEvent, redactUrl } from "../redact";

const PAY = "0123456789abcdef0123456789abcdef";
const PARENT = "Abc_def-0123456789abcdefghijklmnopqrstuvwxy";

describe("analytics redaction (security review of #451)", () => {
  it("replaces the pay token on every Elemental sign-up page and drops its query values", () => {
    expect(redactUrl(`https://passionseed.org/hackathon/join/${PAY}`)).toBe("https://passionseed.org/hackathon/join/[token]");
    expect(redactUrl(`https://passionseed.org/hackathon/join/${PAY}/questions?phase=start`)).toBe(
      "https://passionseed.org/hackathon/join/[token]/questions?phase=redacted",
    );
    expect(redactUrl(`https://passionseed.org/hackathon/join/${PAY}/hand-in`)).toBe(
      "https://passionseed.org/hackathon/join/[token]/hand-in",
    );
    expect(redactUrl(`https://passionseed.org/hackathon/join/${PAY}?discord=joined`)).not.toContain(PAY);
  });

  it("replaces a parent's link token", () => {
    expect(redactUrl(`https://passionseed.org/hackathon/elemental/parent/${PARENT}`)).toBe(
      "https://passionseed.org/hackathon/elemental/parent/[token]",
    );
  });

  it("covers the other links that carry a credential in the path", () => {
    for (const path of ["/shift/join/", "/shift/parent/", "/shift/island/parent/", "/hackathon/register/invite/", "/pay/"]) {
      expect(redactUrl(`https://passionseed.org${path}abcdefghijklmnopqrstuvwx`)).toBe(`https://passionseed.org${path}[token]`);
    }
  });

  it("leaves the demos, ordinary pages and harmless query values alone", () => {
    expect(redactUrl("https://passionseed.org/hackathon/join/demo?start=new")).toBe("https://passionseed.org/hackathon/join/demo?start=new");
    expect(redactUrl("https://passionseed.org/hackathon/elemental/parent")).toBe("https://passionseed.org/hackathon/elemental/parent");
    expect(redactUrl("https://passionseed.org/hackathon/elemental?utm_source=ig")).toBe("https://passionseed.org/hackathon/elemental?utm_source=ig");
  });

  it("drops secret-looking query values and the fragment anywhere", () => {
    const out = redactUrl(`https://passionseed.org/auth/confirm?token_hash=x1&code=123456&next=/me#access_token=${PARENT}`);
    expect(out).toBe("https://passionseed.org/auth/confirm?token_hash=redacted&code=redacted&next=%2Fme");
    expect(redactUrl(`https://passionseed.org/x?ref=${PAY}`)).toBe("https://passionseed.org/x?ref=redacted");
  });

  it("redacts the event and keeps its type", () => {
    expect(redactAnalyticsEvent({ type: "pageview" as const, url: `https://passionseed.org/hackathon/join/${PAY}` })).toEqual({
      type: "pageview",
      url: "https://passionseed.org/hackathon/join/[token]",
    });
  });
});
