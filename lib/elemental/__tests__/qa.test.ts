import { normalizeMeetUrl, parseQaFeed, qaByElement, qaClockLabel, qaDay, qaLinkOpen, qaTimeLabel, sortQaForElement } from "../core/qa";

const S = { startsAt: "2026-12-07T14:00:00+07:00", minutes: 60 as const };
const ms = (iso: string) => Date.parse(iso);

describe("qaLinkOpen", () => {
  it("opens 10 minutes before the start and closes at the end", () => {
    expect(qaLinkOpen(S, ms("2026-12-07T13:49:59+07:00"))).toBe(false);
    expect(qaLinkOpen(S, ms("2026-12-07T13:50:00+07:00"))).toBe(true);
    expect(qaLinkOpen(S, ms("2026-12-07T14:59:59+07:00"))).toBe(true);
    expect(qaLinkOpen(S, ms("2026-12-07T15:00:00+07:00"))).toBe(false);
  });
});

describe("labels", () => {
  it("are Bangkok time on every machine", () => {
    expect(qaDay(S)).toBe("2026-12-07");
    expect(qaClockLabel(S)).toBe("14:00 ถึง 15:00");
    expect(qaTimeLabel({ startsAt: "2026-12-09T20:30:00+07:00", minutes: 30 })).toBe("พ. 9 ธ.ค. 20:30 ถึง 21:00");
  });
});

describe("sortQaForElement", () => {
  it("puts the team's element first, each group in time order", () => {
    const list = [
      { startsAt: "2026-12-06T10:00:00+07:00", element: "fire" as const },
      { startsAt: "2026-12-08T10:00:00+07:00", element: "water" as const },
      { startsAt: "2026-12-07T10:00:00+07:00", element: "water" as const },
      { startsAt: "2026-12-06T09:00:00+07:00", element: null },
    ];
    expect(sortQaForElement(list, "water").map((s) => `${s.element}@${s.startsAt.slice(8, 10)}`)).toEqual(["water@07", "water@08", "null@06", "fire@06"]);
    expect(sortQaForElement(list, null)[0].element).toBeNull();
  });
});

describe("parseQaFeed", () => {
  it("keeps good sessions in time order and cleans each one", () => {
    const sessions = parseQaFeed({
      sessions: [
        { org: "b-org", name: " B ", element: "fire", startsAt: "2026-12-07T10:00:00+07:00", minutes: 30, meetUrl: "https://meet.google.com/abc-defg-hij" },
        { org: "a-org", name: "A", element: "metal", startsAt: "2026-12-06T10:00:00+07:00", minutes: 60, meetUrl: "https://evil.test/x" },
        { org: "../x", name: "bad", element: "fire", startsAt: "2026-12-06T10:00:00+07:00", minutes: 60 },
        { org: "c-org", name: "C", element: "air", startsAt: "2026-12-06T10:00:00+07:00", minutes: 45 },
      ],
    });
    expect(sessions).toEqual([
      { org: "a-org", name: "A", element: null, startsAt: "2026-12-06T03:00:00.000Z", minutes: 60, meetUrl: null },
      { org: "b-org", name: "B", element: "fire", startsAt: "2026-12-07T03:00:00.000Z", minutes: 30, meetUrl: "https://meet.google.com/abc-defg-hij" },
    ]);
    expect(parseQaFeed(null)).toEqual([]);
  });

  it("keeps a poster path under /hackathon/poster/ and drops anything else", () => {
    const base = { org: "a-org", name: "A", element: "air", startsAt: "2026-12-06T10:00:00+07:00", minutes: 60 };
    const [kept] = parseQaFeed({ sessions: [{ ...base, posterPath: "/hackathon/poster/elemental/qa/sheets/qa-a-org.webp" }] });
    expect(kept.posterPath).toBe("/hackathon/poster/elemental/qa/sheets/qa-a-org.webp");
    const [dropped] = parseQaFeed({ sessions: [{ ...base, posterPath: "https://evil.test/x.webp" }] });
    expect("posterPath" in dropped).toBe(false);
  });

  it("groups by element in the fixed order", () => {
    const grouped = qaByElement([{ element: "fire" as const }, { element: "water" as const }, { element: null }]);
    expect([...grouped.keys()]).toEqual(["water", "fire"]);
  });

  it("only takes meet.google.com links", () => {
    expect(normalizeMeetUrl("https://meet.google.com/abc-defg-hij#x")).toBe("https://meet.google.com/abc-defg-hij");
    expect(normalizeMeetUrl("https://user:pw@meet.google.com/abc-defg-hij")).toBeNull();
    expect(normalizeMeetUrl("https://meet.google.com:8443/abc-defg-hij")).toBeNull();
  });
});
