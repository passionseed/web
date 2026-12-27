import {
  appFromUserAgent,
  cleanRfwEvent,
  refHost,
  rfwAttributionSchema,
  sourceLabel,
  summarizeRfwFunnel,
  touchFromSearch,
  type RfwFunnelRow,
} from "../rfwFunnel";

const SID = "0b6c3a4e-1d2f-4a5b-9c8d-7e6f5a4b3c2d";
const SID2 = "1b6c3a4e-1d2f-4a5b-9c8d-7e6f5a4b3c2d";

describe("cleanRfwEvent", () => {
  it("keeps a known step with its tags and sets the host from the request", () => {
    expect(
      cleanRfwEvent({ sid: SID, step: "view", detail: "info", source: "IG", campaign: "demo_day" }, "www.passionseed.org:443"),
    ).toEqual({ sid: SID, step: "view", detail: "info", source: "ig", campaign: "demo_day", host: "www.passionseed.org" });
  });

  it("rejects unknown steps and non-UUID ids", () => {
    expect(cleanRfwEvent({ sid: SID, step: "drop_table" }, "passionseed.org")).toBeNull();
    expect(cleanRfwEvent({ sid: "abc", step: "view" }, "passionseed.org")).toBeNull();
  });

  it("drops malformed tags instead of storing them", () => {
    const clean = cleanRfwEvent({ sid: SID, step: "view", source: "<script>", host: "evil.com" }, "passionseed.org");
    expect(clean).toEqual({ sid: SID, step: "view", host: "passionseed.org" });
  });
});

describe("touchFromSearch", () => {
  it("reads every UTM tag, lower-cased", () => {
    expect(touchFromSearch("?utm_source=LINE&utm_medium=group&utm_campaign=rfw&utm_content=poster_a&utm_term=x")).toEqual({
      source: "line",
      medium: "group",
      campaign: "rfw",
      content: "poster_a",
      term: "x",
    });
  });

  it("falls back to ?src= and then to an ad click id", () => {
    expect(touchFromSearch("?src=ig").source).toBe("ig");
    expect(touchFromSearch("?fbclid=abc").source).toBe("facebook");
    expect(touchFromSearch("").source).toBeUndefined();
  });
});

describe("appFromUserAgent", () => {
  it("names in-app browsers", () => {
    expect(appFromUserAgent("Mozilla/5.0 (iPhone) Line/14.1.0")).toBe("line");
    expect(appFromUserAgent("Mozilla/5.0 Instagram 300.0")).toBe("instagram");
    expect(appFromUserAgent("Mozilla/5.0 [FBAN/FBIOS;FBAV/400.0]")).toBe("facebook");
    expect(appFromUserAgent("Mozilla/5.0 (Macintosh) Safari/605.1")).toBeUndefined();
  });
});

describe("refHost", () => {
  it("keeps an outside site and ignores our own", () => {
    expect(refHost("https://l.instagram.com/?u=x", "www.passionseed.org")).toBe("l.instagram.com");
    expect(refHost("https://www.passionseed.org/hackathon", "passionseed.org")).toBeUndefined();
    expect(refHost("", "passionseed.org")).toBeUndefined();
  });
});

describe("sourceLabel", () => {
  it("prefers the UTM source, then the app, then the referrer", () => {
    expect(sourceLabel({ source: "ig", app: "line" })).toBe("ig");
    expect(sourceLabel({ app: "line", ref: "x.com" })).toBe("line (app)");
    expect(sourceLabel({ ref: "x.com" })).toBe("x.com");
    expect(sourceLabel(undefined)).toBe("direct");
  });
});

describe("rfwAttributionSchema", () => {
  it("never fails on junk, it drops it", () => {
    expect(rfwAttributionSchema.parse({ first: { source: "ig", landing: "javascript:x" }, last: "nope" })).toEqual({
      first: { source: "ig" },
    });
  });
});

describe("summarizeRfwFunnel", () => {
  const row = (data: Record<string, unknown>): RfwFunnelRow => ({ event_data: data, created_at: "2026-12-14T10:00:00Z" });

  it("counts people per step and by source, with sign-ups and paid from the table", () => {
    const rows = [
      row({ sid: SID, step: "view", detail: "info", source: "ig", campaign: "rfw" }),
      row({ sid: SID, step: "view", detail: "info", source: "ig" }),
      row({ sid: SID, step: "form_start", detail: "quick", source: "ig" }),
      row({ sid: SID, step: "submitted", detail: "quick", source: "ig" }),
      row({ sid: SID, step: "cta_click", detail: "info:hero" }),
      row({ sid: SID, step: "invalid", detail: "phone,fullName" }),
      row({ sid: SID2, step: "view", detail: "parent", app: "line" }),
      row({ sid: SID2, step: "parent_shared", detail: "line" }),
    ];
    const summary = summarizeRfwFunnel(rows, [
      { source: "ig", status: "paid", form: "quick" },
      { source: "ig", status: "declined", form: "quick" },
      { source: "line (app)", status: "new", form: "high" },
    ]);

    const stage = (key: string) => summary.stages.find((s) => s.key === key)!;
    expect(stage("visitors").people).toBe(2);
    expect(stage("form_start")).toMatchObject({ people: 1, fromPrevious: 0.5 });
    expect(stage("signups").people).toBe(2);
    expect(stage("paid")).toMatchObject({ people: 1, fromPrevious: 0.5 });

    expect(summary.bySource).toEqual([
      { source: "ig", visitors: 1, formStarts: 1, signups: 1, paid: 1 },
      { source: "line (app)", visitors: 1, formStarts: 0, signups: 1, paid: 0 },
    ]);
    expect(summary.byCampaign).toEqual([{ campaign: "rfw", people: 1 }]);
    expect(summary.byApp).toEqual([{ app: "line", people: 1 }]);
    expect(summary.invalidFields).toEqual([
      { field: "fullName", people: 1 },
      { field: "phone", people: 1 },
    ]);
    expect(summary.parentShared).toEqual([{ how: "line", people: 1 }]);
    expect(summary.statuses.find((s) => s.status === "paid")?.count).toBe(1);
  });

  it("keeps people who asked to talk first out of sign-ups until they join", () => {
    const summary = summarizeRfwFunnel(
      [row({ sid: SID, step: "submitted", detail: "talk" }), row({ sid: SID2, step: "submitted", detail: "quick" })],
      [
        { source: "ig", status: "new", form: "talk" },
        { source: "ig", status: "paid", form: "talk" },
        { source: "ig", status: "new", form: "quick" },
      ],
    );
    const people = (key: string) => summary.stages.find((s) => s.key === key)!.people;
    expect(people("talk")).toBe(2);
    expect(people("signups")).toBe(2);
    expect(people("paid")).toBe(1);
    expect(people("submitted")).toBe(1);
  });

  it("ignores rows that aren't funnel events", () => {
    expect(summarizeRfwFunnel([row({ nope: true })], []).stages[0].people).toBe(0);
  });
});
