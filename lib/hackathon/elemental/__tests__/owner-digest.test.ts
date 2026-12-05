import { DIGEST_DAYS, bangkokDaysBetween, digestSendAt, digestStatus, isDigestDay, nextDigestDay, ownerDigestContent } from "../owner-digest";
import { buildOwnerFeed } from "../owner-feed";
import { DEMO_NOW, demoOwnerFeed } from "../owner-feed-demo";

const bkk = (iso: string) => new Date(`${iso}+07:00`);

describe("digest days", () => {
  it("are 6, 8, 10 and 12 Dec at 09:00 Bangkok", () => {
    expect(DIGEST_DAYS).toEqual(["2026-12-06", "2026-12-08", "2026-12-10", "2026-12-12"]);
    expect(digestSendAt("2026-12-06").toISOString()).toBe("2026-12-06T02:00:00.000Z");
    expect(isDigestDay("2026-12-07")).toBe(false);
    expect(nextDigestDay("2026-12-07")).toBe("2026-12-08");
    expect(nextDigestDay("2026-12-13")).toBeNull();
    expect(bangkokDaysBetween("2026-12-06", "2026-12-08")).toBe(2);
  });
});

describe("digestStatus: an update at least every 2 days", () => {
  it("chases nobody before the first digest", () => {
    expect(digestStatus([], bkk("2026-12-06T08:59:00"))).toMatchObject({ lastDay: null, overdue: false, nextDay: "2026-12-06" });
  });

  it("flags an owner with no digest once the first is due", () => {
    expect(digestStatus([], bkk("2026-12-06T09:00:00"))).toMatchObject({ overdue: true, daysSince: 0 });
  });

  it("is on track up to 2 days after the last digest, overdue on the 3rd", () => {
    expect(digestStatus(["2026-12-06"], bkk("2026-12-08T08:00:00"))).toMatchObject({ daysSince: 2, overdue: false, nextDay: "2026-12-08" });
    expect(digestStatus(["2026-12-06"], bkk("2026-12-09T08:00:00"))).toMatchObject({ daysSince: 3, overdue: true, nextDay: "2026-12-10" });
  });

  it("points to the next day once today's went, and stops after Demo Day", () => {
    expect(digestStatus(["2026-12-06", "2026-12-08"], bkk("2026-12-08T10:00:00"))).toMatchObject({ lastDay: "2026-12-08", nextDay: "2026-12-10" });
    expect(digestStatus(["2026-12-12"], bkk("2026-12-20T10:00:00"))).toMatchObject({ overdue: false, nextDay: null });
  });
});

describe("ownerDigestContent", () => {
  it("has the headline, every team, the live link and no em dash", () => {
    const feed = demoOwnerFeed("water", DEMO_NOW);
    const c = ownerDigestContent({ orgName: "องค์กรตัวอย่าง", feed, day: "2026-12-08", ownerUrl: "https://www.passionseed.org/hackathon/elemental/owner#teams" });
    expect(c.subject).toBe("อัปเดตทีมธาตุน้ำ อ. 8 ธ.ค. | Elemental Hackathon");
    expect(c.text).toContain("ใน 2 วันที่ผ่านมา");
    for (const t of feed.teams) {
      expect(c.text).toContain(t.label);
      expect(c.html).toContain(t.label);
    }
    expect(c.html).toContain('href="https://www.passionseed.org/hackathon/elemental/owner#teams"');
    for (const part of [c.subject, c.text, c.html]) expect(part).not.toMatch(/[—–]/);
  });

  it("escapes what students typed", () => {
    const feed = buildOwnerFeed({
      element: "fire",
      now: DEMO_NOW,
      unmatchedBookings: 0,
      teams: [
        {
          id: "1",
          hackathonTeamId: null,
          boardName: "<b>Fire</b>",
          boardHidden: false,
          checkinDays: [],
          testers: [{ at: "2026-12-07T10:00:00Z", tried: '<img src=x onerror="alert(1)">', changed: null }],
          bookings: [],
          handedIn: false,
        },
      ],
    });
    const { html } = ownerDigestContent({ orgName: "A & B", feed, day: "2026-12-08", ownerUrl: "https://x.test/o" });
    expect(html).not.toContain("<img");
    expect(html).not.toContain("<b>Fire</b>");
    expect(html).toContain("&lt;img src=x onerror=&quot;alert(1)&quot;&gt;");
    expect(html).toContain("A &amp; B");
  });
});
