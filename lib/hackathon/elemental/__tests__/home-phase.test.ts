import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";

import { checklist, currentWorkshop, handInShown, homeMoments, homePhase, nextStep, phaseLineTh, timeLeftTh, type HomeFacts } from "../home-phase";
import { KICKOFF_AT, handInOpen, handInStarted } from "../research";

const bkk = (s: string) => new Date(`${s}+07:00`);
/** The hand-in moment from facts.ts, so a change of time there needs no edit here. */
const HAND_IN_AT = homeMoments().handInAt;
/** The opening slot in facts.ts, typed out once so a change there shows up here. */
const OPENING = ELEMENTAL.schedule.find((s) => s.kind === "open")!;
const OPEN_AT = new Date(`${OPENING.date}T${OPENING.time}:00+07:00`);

const fresh: HomeFacts = {
  discordConnected: true,
  needsTeammates: false,
  teamChangeOpen: true,
  boardNamed: true,
  beforeStartDone: true,
  handedIn: false,
  islandOpen: false,
};

describe("homePhase (dates from ELEMENTAL.schedule)", () => {
  it.each([
    ["2026-11-30T12:00:00", "before"],
    ["2026-12-04T18:59:00", "before"],
    ["2026-12-04T19:00:00", "opening"],
    ["2026-12-04T23:59:00", "opening"],
    ["2026-12-05T00:00:00", "workshops"],
    ["2026-12-06T21:00:00", "workshops"],
    // Presenting moved to Mon 7 Dec 19:00 (2026-12-04): workshops run through Monday.
    ["2026-12-07T21:00:00", "workshops"],
    ["2026-12-08T00:00:00", "build"],
    ["2026-12-09T23:59:00", "build"],
    ["2026-12-10T00:00:00", "handin"],
    ["2026-12-12T15:00:00", "after"],
  ])("%s is %s", (when, phase) => {
    expect(homePhase(bkk(when))).toBe(phase);
  });
  it("is hand-in day until the hand-in time in facts.ts, then after", () => {
    expect(homePhase(HAND_IN_AT)).toBe("handin");
    expect(homePhase(new Date(HAND_IN_AT.getTime() + 60_000))).toBe("after");
  });
});

describe("nextStep before the opening", () => {
  const now = bkk("2026-12-01T12:00:00");
  it("saves the date with the Discord step first, then the team, then a board name, then the date alone", () => {
    expect(nextStep("before", { ...fresh, discordConnected: false, needsTeammates: true, boardNamed: false }, now)).toEqual({
      kind: "save-the-date",
      at: OPEN_AT,
      connectDiscord: true,
    });
    expect(nextStep("before", { ...fresh, needsTeammates: true, boardNamed: false }, now)).toEqual({
      kind: "team",
      closesAt: new Date("2026-12-06T23:59:59+07:00"),
    });
    expect(nextStep("before", { ...fresh, boardNamed: false }, now).kind).toBe("name");
    expect(nextStep("before", fresh, now)).toEqual({ kind: "save-the-date", at: OPEN_AT, connectDiscord: false });
  });

  it("skips the team once team changes close, and a name that can't be set yet", () => {
    expect(nextStep("before", { ...fresh, needsTeammates: true, teamChangeOpen: false }, now).kind).toBe("save-the-date");
    expect(nextStep("before", { ...fresh, boardNamed: null }, now).kind).toBe("save-the-date");
  });

  it("never puts the parent sign-off or the hand-in in the big card before kickoff", () => {
    expect(nextStep("before", { ...fresh, beforeStartDone: false }, now).kind).toBe("save-the-date");
    expect(nextStep("before", { ...fresh, beforeStartDone: true }, now).kind).toBe("save-the-date");
  });
});

describe("nextStep later on", () => {
  it("opening night is Discord", () => {
    expect(nextStep("opening", fresh, bkk("2026-12-04T19:30:00")).kind).toBe("opening");
  });

  it("workshops show today's or the next one", () => {
    const at = (s: string) => nextStep("workshops", fresh, bkk(s));
    expect(at("2026-12-05T08:00:00")).toMatchObject({ kind: "workshop", started: false, slot: { time: "10:00", date: "2026-12-05" } });
    // The morning one stays up until halfway to the evening one (14:30), then the evening one.
    expect(at("2026-12-05T10:30:00")).toMatchObject({ kind: "workshop", started: true, slot: { time: "10:00", date: "2026-12-05" } });
    expect(at("2026-12-05T14:00:00")).toMatchObject({ kind: "workshop", started: true, slot: { time: "10:00" } });
    expect(at("2026-12-05T15:00:00")).toMatchObject({ kind: "workshop", started: false, slot: { time: "19:00", date: "2026-12-05" } });
    expect(at("2026-12-05T20:00:00")).toMatchObject({ kind: "workshop", started: true, slot: { time: "19:00", date: "2026-12-05" } });
    expect(at("2026-12-06T09:00:00")).toMatchObject({ kind: "workshop", started: false, slot: { date: "2026-12-07" } });
    expect(currentWorkshop(bkk("2026-12-07T22:00:00"))).toMatchObject({ started: true, slot: { date: "2026-12-07" } });
  });

  it("build week is the island once it opens, else Discord", () => {
    expect(nextStep("build", fresh, bkk("2026-12-08T12:00:00")).kind).toBe("build");
    expect(nextStep("build", { ...fresh, islandOpen: true }, bkk("2026-12-08T12:00:00")).kind).toBe("island");
  });

  it("hand-in day puts a missing parent sign-off first, then the hand-in", () => {
    const now = bkk("2026-12-10T09:00:00");
    expect(nextStep("handin", { ...fresh, beforeStartDone: false }, now).kind).toBe("consent");
    expect(nextStep("handin", fresh, now)).toEqual({ kind: "hand-in", at: HAND_IN_AT, handedIn: false });
    expect(nextStep("handin", { ...fresh, beforeStartDone: null, handedIn: true }, now)).toMatchObject({ kind: "hand-in", handedIn: true });
  });

  it("after hand-in: judging, then Demo Day", () => {
    expect(nextStep("after", fresh, bkk("2026-12-11T12:00:00")).kind).toBe("judging");
    expect(nextStep("after", fresh, bkk("2026-12-12T09:00:00")).kind).toBe("demo-day");
    // From the day after Demo Day: the certificate, or the hand-in that leads to it.
    expect(nextStep("after", { ...fresh, handedIn: true }, bkk("2026-12-13T09:00:00"))).toEqual({ kind: "certificate", handedIn: true });
    expect(nextStep("after", { ...fresh, handedIn: false }, bkk("2026-12-13T09:00:00"))).toEqual({ kind: "certificate", handedIn: false });
    // Demo Day is over from the next day: its line and cards go.
    expect(phaseLineTh("after", bkk("2026-12-12T23:00:00"))).toContain("Demo Day");
    expect(phaseLineTh("after", bkk("2026-12-13T09:00:00"))).not.toContain("Demo Day");
  });
});

describe("the hand-in step waits for kickoff (Big, 2026-12-01)", () => {
  it("reads kickoff from the opening slot in facts.ts, the moment the home's phases turn over", () => {
    expect(KICKOFF_AT).toEqual(OPEN_AT);
    expect(homeMoments().openAt).toEqual(OPEN_AT);
  });

  it("hides the hand-in step before kickoff and shows it from kickoff on", () => {
    const justBefore = new Date(OPEN_AT.getTime() - 60_000);
    expect(handInShown(homePhase(justBefore))).toBe(false);
    expect(handInShown(homePhase(OPEN_AT))).toBe(true);
    expect(handInShown(homePhase(HAND_IN_AT))).toBe(true);
  });

  it("takes hand-ins only from kickoff to the deadline", () => {
    expect(handInStarted(new Date(OPEN_AT.getTime() - 1))).toBe(false);
    expect(handInOpen(new Date(OPEN_AT.getTime() - 1))).toBe(false);
    expect(handInOpen(OPEN_AT)).toBe(true);
    expect(handInOpen(HAND_IN_AT)).toBe(true);
    expect(handInOpen(new Date(HAND_IN_AT.getTime() + 1))).toBe(false);
  });
});

describe("checklist", () => {
  it("ticks what is done and leaves out what can't apply", () => {
    expect(checklist("before", { ...fresh, discordConnected: false, boardNamed: null, beforeStartDone: null })).toEqual([
      { key: "account", label: "บัญชี", done: true },
      { key: "discord", label: "Discord", done: false },
      { key: "team", label: "ทีม", done: true },
    ]);
    expect(checklist("handin", { ...fresh, beforeStartDone: false }).map((i) => [i.key, i.done])).toEqual([
      ["account", true],
      ["discord", true],
      ["team", true],
      ["name", true],
      ["consent", false],
      ["hand-in", false],
    ]);
  });
});

describe("copy helpers", () => {
  it("phase line counts Bangkok days to the opening", () => {
    expect(phaseLineTh("before", bkk("2026-12-02T08:00:00"))).toBe("อีก 2 วันเปิดงาน");
    expect(phaseLineTh("before", bkk("2026-12-03T23:30:00"))).toBe("พรุ่งนี้เปิดงาน 19:00 น.");
    expect(phaseLineTh("before", bkk("2026-12-04T01:00:00"))).toBe("เปิดงานคืนนี้ 19:00 น.");
    expect(phaseLineTh("after", bkk("2026-12-12T10:00:00"))).toContain("Demo Day");
  });

  it("time left", () => {
    const from = bkk("2026-12-01T12:00:00");
    expect(timeLeftTh(from, bkk("2026-12-03T15:00:00"))).toBe("2 วัน 3 ชม.");
    expect(timeLeftTh(from, bkk("2026-12-01T15:20:00"))).toBe("3 ชม. 20 นาที");
    expect(timeLeftTh(from, bkk("2026-12-01T12:12:30"))).toBe("12 นาที");
    expect(timeLeftTh(from, bkk("2026-11-30T12:00:00"))).toBe("0 นาที");
  });
});
