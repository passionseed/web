import { STOP_GUIDES } from "@/lib/content/shift-high/stop-guide";
import { STOPS } from "@/lib/content/shift-high/stops";
import { LESSONS } from "@/lib/elemental/web/lessons";

import { APPROVAL_STOPS, focusOf, type LoopTeam, mentorQueue, nextStep, openChecks, openSlots, sendWork, writeNote } from "../loop";
import { SAMPLE_NOW, SAMPLE_TEAMS } from "../loopSample";
import { stopCoachPrompt } from "../stopCoach";

const at = "2027-01-14T17:00:00+07:00";
const later = "2027-01-15T20:00:00+07:00";
const [mine] = SAMPLE_TEAMS;
const work = { work: ["ภาพร่าง"], changed: "x", help: null, done: "yes" as const };
const lines = { mentor: "พี่", saw: "a", better: "b", question: "c", oneThing: "d", green: false };
const at7: LoopTeam = { ...mine, stop: 7, sends: [], notes: [], focus: null };

describe("sending work", () => {
  it("moves the ship on at once, records the last one thing, and asks for a talk", () => {
    const sent = sendWork(mine, work, at);
    expect(sent.stop).toBe(4);
    expect(sent.sends.at(-1)).toMatchObject({ stop: 3, status: "sent", lastThing: { text: mine.focus?.text, done: "yes" } });
    expect(focusOf(sent)).toBe(STOPS[3].seed.now);
    expect(nextStep(mine)).toBe("send");
    expect(nextStep(sent)).toBe("book");
  });

  it("waits for a mentor at stop 7 only", () => {
    expect(APPROVAL_STOPS).toEqual([7]);
    const sent = sendWork(at7, work, at);
    expect(sent.stop).toBe(7);
    expect(sent.sends.at(-1)?.status).toBe("waiting");
  });
});

describe("a mentor's note", () => {
  it("sets the one thing, closes the talk and lets the next work start", () => {
    const talked = { ...sendWork(mine, work, at), talk: { at: later, kind: "evening" as const } };
    expect(nextStep(talked)).toBe("talk");
    const noted = writeNote(talked, { ...lines, seen: [true, false] }, later);
    expect(noted).toMatchObject({ stop: 4, talk: null, focus: { text: "d", by: "note" } });
    expect(noted.notes.at(-1)?.stop).toBe(3);
    expect(nextStep(noted)).toBe("send");
    expect(openChecks(noted)).toContainEqual({ stop: 3, check: STOPS[2].checks[1] });
  });

  it("finishes stop 7 only when both checks were seen", () => {
    const sent = sendWork(at7, work, at);
    expect(writeNote(sent, { ...lines, seen: [true, true] }, later).finished).toBe(true);
    const back = writeNote(sent, { ...lines, seen: [true, false] }, later);
    expect(back.finished).toBe(false);
    expect(back.sends.at(-1)?.status).toBe("returned");
    expect(nextStep(back)).toBe("send");
  });
});

describe("booking", () => {
  it("offers 19:00 on ordinary days and the session on Mon, Wed and Sat", () => {
    const slots = openSlots(SAMPLE_NOW, ["2027-01-14T19:00:00+07:00"], 3);
    expect(slots.map((s) => `${s.at.slice(8, 10)} ${s.kind}`)).toEqual(["15 evening", "16 session", "17 evening", "18 session", "19 evening", "20 session"]);
  });

  it("never offers a team of one a talk alone with a mentor", () => {
    expect(openSlots(SAMPLE_NOW, [], 1).every((s) => s.kind === "session")).toBe(true);
  });

  it("does not offer a time that has passed", () => {
    expect(openSlots("2027-01-14T19:30:00+07:00", [], 3)[0].at).toContain("2027-01-15");
  });
});

it("queues stuck teams, then talks, then unanswered work, and leaves out the rest", () => {
  expect(mentorQueue(SAMPLE_TEAMS).map((t) => t.id)).toEqual(["c", "b", "d"]);
});

describe("the curriculum", () => {
  it("has a guide for every stop and links only lessons that exist", () => {
    const ids = new Set(LESSONS.map((l) => l.id));
    for (const stop of STOPS) {
      const guide = STOP_GUIDES[stop.n];
      if (guide.lesson) expect(ids.has(guide.lesson.id)).toBe(true);
    }
  });

  it("uses no em or en dashes in the guides, the sample teams or the coach prompt", () => {
    const text = JSON.stringify([STOP_GUIDES, SAMPLE_TEAMS]) + STOPS.map((s) => stopCoachPrompt(s.n, "x")).join();
    expect(text).not.toMatch(/[\u2013\u2014]/);
  });
});
