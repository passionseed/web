import {
  OWNER_FEED_NOTES_PER_TEAM,
  bookingLine,
  buildOwnerFeed,
  feedTeamKey,
  handinDueLabel,
  ownerDigestHeadline,
  ownerFeedHeadline,
  ownerTeamLabel,
  placeholderName,
  safeProgressText,
  teamStatusLine,
  type FeedTeamInput,
} from "../owner-feed";
import { DEMO_NOW, demoOwnerFeed } from "../owner-feed-demo";

const NOW = new Date("2026-12-08T02:00:00Z"); // Tue 8 Dec, 09:00 Bangkok

const team = (over: Partial<FeedTeamInput> = {}): FeedTeamInput => ({
  id: "11111111-2222-4333-8444-555555555555",
  hackathonTeamId: "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee",
  boardName: "Rainmakers",
  boardHidden: false,
  checkinDays: [],
  testers: [],
  bookings: [],
  handedIn: false,
  ...over,
});

describe("team names (privacy rule 1)", () => {
  it("shows the board name when staff haven't hidden it", () => {
    expect(ownerTeamLabel(team())).toEqual({ label: "Rainmakers", named: true });
  });

  it("uses the placeholder for a hidden, empty, too long or contact-holding board name", () => {
    for (const over of [{ boardHidden: true }, { boardName: null }, { boardName: "  " }, { boardName: "x".repeat(41) }, { boardName: "ig: rain.makers" }, { boardName: "ทีม 0812345678" }]) {
      const { label, named } = ownerTeamLabel(team(over));
      expect(named).toBe(false);
      expect(label).toMatch(/^ทีมปริศนา [2-9A-HJ-NP-Z]{4}$/);
    }
  });

  it("gives a team the same placeholder every time, keyed like the board (t + 10 hex of the hackathon team)", () => {
    expect(feedTeamKey(team())).toBe("taaaaaaaabb");
    expect(feedTeamKey(team({ hackathonTeamId: null }))).toBe("e1111111122");
    expect(placeholderName("taaaaaaaabb")).toBe(placeholderName("taaaaaaaabb"));
    expect(placeholderName("taaaaaaaabb")).not.toBe(placeholderName("e1111111122"));
  });
});

describe("progress text (privacy rules 2 and 3)", () => {
  it("drops text holding a contact, and empty or over-long text", () => {
    expect(safeProgressText("โทร 081-234-5678 ได้เลย")).toBeNull();
    expect(safeProgressText("แอดไลน์ id: rainmaker")).toBeNull();
    expect(safeProgressText("ดูที่ rainmakers.com")).toBeNull();
    expect(safeProgressText("ถาม @someone")).toBeNull();
    expect(safeProgressText("   ")).toBeNull();
    expect(safeProgressText("ก".repeat(201))).toBeNull();
    expect(safeProgressText(null)).toBeNull();
  });

  it("keeps plain progress text, tidied", () => {
    expect(safeProgressText("  ให้แม่ค้า\nลองใช้ถัง  ")).toBe("ให้แม่ค้า ลองใช้ถัง");
  });

  it("only ever outputs the tried and changed fields of an entry", () => {
    const feed = buildOwnerFeed({
      element: "water",
      now: NOW,
      unmatchedBookings: 0,
      teams: [team({ testers: [{ at: "2026-12-07T10:00:00Z", tried: "ลองถัง", changed: "เพิ่มตะแกรง" }] })],
    });
    expect(Object.keys(feed.teams[0].notes[0]).sort()).toEqual(["at", "changed", "tried"]);
  });

  it("drops a note whose fields all trip the filter but still counts the test", () => {
    const feed = buildOwnerFeed({
      element: "water",
      now: NOW,
      unmatchedBookings: 0,
      teams: [team({ testers: [{ at: "2026-12-07T10:00:00Z", tried: "ไลน์ @abc", changed: null }] })],
    });
    expect(feed.teams[0].notes).toEqual([]);
    expect(feed.teams[0].testers).toBe(1);
  });
});

describe("buildOwnerFeed", () => {
  it("keeps only the last two days, newest first, at most three notes", () => {
    const testers = [
      { at: "2026-12-05T10:00:00Z", tried: "เก่าเกินไป", changed: null }, // older than 48 h
      { at: "2026-12-08T03:00:00Z", tried: "อนาคต", changed: null }, // after now
      ...["2026-12-06T03:00:00Z", "2026-12-07T01:00:00Z", "2026-12-07T09:00:00Z", "2026-12-08T01:00:00Z"].map((at, i) => ({ at, tried: `ครั้งที่ ${i + 1}`, changed: null })),
    ];
    const feed = buildOwnerFeed({ element: "water", now: NOW, unmatchedBookings: 0, teams: [team({ testers })] });
    const t = feed.teams[0];
    expect(t.testers).toBe(4);
    expect(t.notes).toHaveLength(OWNER_FEED_NOTES_PER_TEAM);
    expect(t.notes.map((n) => n.tried)).toEqual(["ครั้งที่ 4", "ครั้งที่ 3", "ครั้งที่ 2"]);
  });

  it("counts a team active today on a check-in or a tester entry today, Bangkok time", () => {
    const feed = buildOwnerFeed({
      element: "fire",
      now: NOW,
      unmatchedBookings: 2,
      teams: [
        team({ id: "a", boardName: "Zeta", checkinDays: ["2026-12-08"] }),
        // 17:30Z on 7 Dec is 00:30 on 8 Dec in Bangkok.
        team({ id: "b", boardName: "Alpha", testers: [{ at: "2026-12-07T17:30:00Z", tried: "x", changed: null }] }),
        team({ id: "c", boardName: "Beta", checkinDays: ["2026-12-07"] }),
        team({ id: "d", boardName: "Gamma" }),
      ],
    });
    expect(feed.total).toBe(4);
    expect(feed.activeToday).toBe(2);
    expect(feed.active).toBe(3);
    expect(feed.unmatchedBookings).toBe(2);
    // Active today, then active in the window, then quiet.
    expect(feed.teams.map((t) => t.id)).toEqual(["b", "a", "c", "d"]);
    expect(ownerFeedHeadline(feed)).toBe("วันนี้ 2 จาก 4 ทีมมีความเคลื่อนไหว");
    expect(ownerDigestHeadline(feed)).toBe("ใน 2 วันที่ผ่านมา 3 จาก 4 ทีมมีความคืบหน้า");
  });

  it("shows a team that logged a tester entry as checked in, like the nightly card", () => {
    const [t] = buildOwnerFeed({
      element: "earth",
      now: NOW,
      unmatchedBookings: 0,
      // 01:00Z on 8 Dec is 08:00 on 8 Dec in Bangkok; no /checkin row.
      teams: [team({ testers: [{ at: "2026-12-08T01:00:00Z", tried: "a", changed: null }] })],
    }).teams;
    expect(t.checkedInToday).toBe(true);
    expect(teamStatusLine(t).startsWith("เช็กอินวันนี้")).toBe(true);
  });

  it("says so when no team has the element", () => {
    const feed = buildOwnerFeed({ element: "aether", now: NOW, unmatchedBookings: 0, teams: [] });
    expect(ownerFeedHeadline(feed)).toBe("ยังไม่มีทีมที่ทำโจทย์ธาตุนี้");
  });

  it("writes each team's status as facts only", () => {
    const [t] = buildOwnerFeed({
      element: "earth",
      now: NOW,
      unmatchedBookings: 0,
      teams: [team({ checkinDays: ["2026-12-07"], handedIn: true, testers: [{ at: "2026-12-07T10:00:00Z", tried: "a", changed: "b" }] })],
    }).teams;
    expect(teamStatusLine(t)).toBe("เช็กอินเมื่อวาน · ทดสอบกับคนจริง 1 ครั้ง · ส่งงานแล้ว");
  });

  it("labels bookings and the hand-in deadline in Bangkok time", () => {
    expect(bookingLine({ slot: "2026-12-08T07:30:00Z", status: "confirmed" })).toBe("อ. 8 ธ.ค. 14:30 ยืนยันแล้ว");
    expect(bookingLine({ slot: "2026-12-09T11:00:00Z", status: "pending" })).toBe("พ. 9 ธ.ค. 18:00 รอคุณรับ");
    expect(handinDueLabel()).toBe("ส่งงานภายใน พฤ. 10 ธ.ค. 18:20");
  });
});

describe("the demo feed", () => {
  it("is made-up data with every state the page shows", () => {
    const feed = demoOwnerFeed("water", DEMO_NOW);
    expect(feed.total).toBe(4);
    expect(feed.teams.some((t) => !t.named)).toBe(true);
    expect(feed.teams.some((t) => t.bookings.length > 0)).toBe(true);
    expect(feed.teams.some((t) => t.notes.length > 0)).toBe(true);
  });
});
