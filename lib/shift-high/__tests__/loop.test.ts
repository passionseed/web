import { blockById, BLOCKS } from "@/lib/content/shift-high/blocks";
import { STOP_GUIDES } from "@/lib/content/shift-high/stop-guide";
import { dayAskAt, STOPS } from "@/lib/content/shift-high/stops";
import { LESSONS } from "@/lib/elemental/web/lessons";

import { foundation, isUntold } from "../foundation";
import { APPROVAL_STOPS, dayLine, FIRST_TRY, focusOf, hasNewWork, type LoopTeam, mentorQueue, nextStep, openSlots, outcomeOf, plusMinutes, provenStops, sendWork, type Slot, saidDay, stopRecord, TALK_MINUTES, toldAbout, unconfirmed, waitingFor, workStop, weakPoint, writeNote } from "../loop";
import { clockOf, MY_TEAMS, newNote, SAMPLE_BOARDS, SAMPLE_NOW, SAMPLE_TEAMS } from "../loopSample";
import { stopCoachPrompt } from "../stopCoach";

const at = "2027-01-21T17:00:00+07:00";
const later = "2027-01-22T20:00:00+07:00";
const [sample] = SAMPLE_TEAMS;
const work = { work: ["ภาพร่าง"], board: [], changed: "x", plan: null, help: null, answer: null, reaction: "none" as const, happened: null, forWho: "x", done: "yes" as const, proof: null };
const lines = { mentor: "พี่", saw: "a", unseen: "b", question: "c", oneThing: "d", when: "วันเสาร์", block: null, seen: null, green: false, confirmed: [], verdicts: {} };
/** Went back from stop 6 to a block a mentor questioned. */
const repairing: LoopTeam = {
  ...sample,
  stop: 6,
  focus: { text: "คุยเพิ่ม 2 คน", when: null, by: "note", block: "who" },
  foundation: foundation({ who: { level: "heard", evidence: { text: "5 คน", item: null }, verdict: { kind: "questioned", why: "กว้างไป", mentor: "พี่", at } } }),
};
const team = (part: Partial<LoopTeam>): LoopTeam => ({ ...sample, stop: 3, sends: [], notes: [], focus: null, foundation: foundation(), ...part });

describe("sending work", () => {
  it("moves the ship on at once, records the last one thing, and asks for a talk", () => {
    const before = team({ focus: { text: "ทำสิ่งนี้", when: null, by: "note", block: "promise" } });
    const sent = sendWork(before, work, at);
    expect(sent.stop).toBe(4);
    expect(sent.sends.at(-1)).toMatchObject({ stop: 3, block: null, status: "sent", lastThing: { text: "ทำสิ่งนี้", done: "yes" } });
    expect(focusOf(sent)).toBe(STOPS[3].seed.now);
    expect(nextStep(before)).toBe("send");
    expect(nextStep(sent)).toBe("book");
  });

  it("keeps the ship where it is when the team goes back to fix a block, and keeps all earlier work", () => {
    expect(workStop(repairing)).toBe(1);
    const sent = sendWork(repairing, work, at);
    expect(sent.stop).toBe(repairing.stop);
    expect(sent.sends).toHaveLength(repairing.sends.length + 1);
    expect(sent.sends.at(-1)).toMatchObject({ stop: 1, block: "who", status: "sent" });
  });

  it("keeps an agreed repair as the one thing through sending and booking, until a mentor's note", () => {
    const sent = sendWork(repairing, work, at);
    const booked: LoopTeam = { ...sent, talk: { at: later, kind: "evening", mentorId: "big" } };
    for (const now of [sent, booked]) {
      expect(focusOf(now)).toBe(focusOf(repairing));
      expect(weakPoint(now).block.id).toBe("who");
    }
    expect(focusOf(writeNote(booked, lines, later))).toBe("d");
  });

  it("waits for a mentor at stop 7 only", () => {
    expect(APPROVAL_STOPS).toEqual([7]);
    const sent = sendWork(team({ stop: 7 }), work, at);
    expect(sent.stop).toBe(7);
    expect(sent.sends.at(-1)?.status).toBe("waiting");
  });
});

describe("a partner step", () => {
  const at5 = team({ stop: 5, proofs: {} });
  it("is never made by sending: nobody tried it, so the ship waits and nothing is ticked", () => {
    const sent = sendWork(at5, { ...work, changed: null, plan: "ครู วันจันทร์" }, at);
    expect(sent.stop).toBe(5);
    expect(provenStops(sent)).toEqual([]);
    expect(nextStep(sent)).toBe("book");
  });
  it("is made when the team says when it happened, and then the ship moves", () => {
    const sent = sendWork(at5, { ...work, reaction: "good", happened: "ใช้จนจบ", proof: "วันจันทร์ 25 ม.ค." }, at);
    expect(sent.stop).toBe(6);
    expect(sent.proofs).toEqual({ 5: "วันจันทร์ 25 ม.ค." });
  });
  it("holds the ship at every stop but the last until the team says the day, with work sent or not", () => {
    for (const { n } of STOPS.slice(0, 6)) {
      const sent = sendWork(team({ stop: n, proofs: {} }), work, at);
      expect(sent.stop).toBe(n);
      expect(waitingFor(sent)).toBe(dayAskAt(n));
      expect(sendWork(sent, { ...work, proof: "วันอังคาร" }, later).stop).toBe(n + 1);
    }
    expect(waitingFor(sendWork(team({ stop: 7 }), work, at))).toBeNull();
  });
  it("does not take a note that it has not happened yet for a day", () => {
    expect(["", " ", "-", "ยังไม่ได้คุย", "ยัง", "ไม่แน่ใจ"].map(saidDay)).toEqual([null, null, null, null, null, null]);
    expect(["วันอังคาร 5 ม.ค.", "เมื่อวาน", "ไม่กี่วันก่อน"].map(saidDay)).toEqual(["วันอังคาร 5 ม.ค.", "เมื่อวาน", "ไม่กี่วันก่อน"]);
  });
  it("stays the team's word until a mentor marks it", () => {
    const sent = sendWork(team({ stop: 2, proofs: { 1: "วันจันทร์" }, confirmed: [1] }), { ...work, proof: "วันอังคาร" }, at);
    expect(dayLine(sent, 1)).toBe("พี่ยืนยันแล้วว่าคุยครบ 3 คน: วันจันทร์");
    expect(dayLine(sent, 2)).toBe("ทีมบอกว่าได้ดูเขาทำจริง: วันอังคาร");
    expect(unconfirmed(sent)).toEqual([2]);
    // A note alone marks nothing: only the mentor's own tick does.
    expect(unconfirmed(writeNote(sent, lines, later))).toEqual([2]);
    expect(unconfirmed(writeNote(sent, { ...lines, confirmed: [2] }, later))).toEqual([]);
    expect(dayLine(sent, 3)).toBeNull();
  });
  it("has a day in the samples for every stop a ship has left", () => {
    for (const one of SAMPLE_TEAMS) expect(provenStops(one)).toEqual(STOPS.map((stop) => stop.n).filter((n) => n < one.stop));
    for (const one of SAMPLE_TEAMS) for (const n of one.confirmed) expect(provenStops(one)).toContain(n);
  });
});

describe("a mentor's note", () => {
  it("sets the one thing and its block, records verdicts, and closes the talk", () => {
    const talked = { ...sendWork(team({}), work, at), talk: { at: later, kind: "evening" as const, mentorId: "big" } };
    expect(nextStep(talked)).toBe("talk");
    const noted = writeNote(talked, { ...lines, block: "who", verdicts: { who: { kind: "questioned", why: "กว้างไป" } } }, at);
    const after = plusMinutes(later, TALK_MINUTES);
    expect(noted.notes.at(-1)?.at).toBe(after);
    expect(noted).toMatchObject({ stop: 4, talk: null, focus: { text: "d", when: "วันเสาร์", by: "note", block: "who" } });
    expect(noted.foundation.who.verdict).toEqual({ kind: "questioned", why: "กว้างไป", mentor: "พี่", at: after });
    expect(nextStep(noted)).toBe("send");
  });

  it("finishes stop 7 only when both checks were seen", () => {
    const sent = sendWork(team({ stop: 7 }), work, at);
    expect(writeNote(sent, { ...lines, seen: [true, true] }, later).finished).toBe(true);
    const back = writeNote(sent, { ...lines, seen: [true, false] }, later);
    expect(back.finished).toBe(false);
    expect(back.sends.at(-1)?.status).toBe("returned");
    expect(nextStep(back)).toBe("send");
  });
});

it("has something to send only once the board has a note no mentor was sent", () => {
  const [item] = SAMPLE_BOARDS.a;
  const added = { ...item, id: "new-0" };
  expect(hasNewWork(sample, [])).toBe(false);
  expect(hasNewWork(sample, [added])).toBe(true);
  expect(hasNewWork(sendWork(sample, { ...work, board: [added] }, at), [added])).toBe(false);
});

it("records only what happened: sent, tried and seen are never mixed up", () => {
  const states = (one: LoopTeam, stop: number) => stopRecord(one, stop);
  expect(states(team({}), 3)).toEqual({ state: "none", words: "ยังไม่ได้ส่งงาน" });
  const untried = sendWork(team({}), { ...work, changed: null, plan: "x" }, at);
  expect(states(untried, 3)).toEqual({ state: "sent", words: "ส่งแล้ว ยังไม่มีใครลอง พี่ยังไม่ดู" });
  // A mentor looking at it does not mean anyone tried it.
  expect(states(writeNote(untried, lines, later), 3).state).toBe("sent");
  const tried = sendWork(team({}), { ...work, reaction: "cant", happened: "x" }, at);
  expect(states(tried, 3)).toEqual({ state: "tried", words: "มีคนลองแล้ว พี่ยังไม่ดู" });
  expect(states(writeNote(tried, lines, later), 3)).toEqual({ state: "seen", words: "มีคนลองแล้ว พี่ดูแล้ว" });
});

it("shows what a team sent for a block it has not said how it knows", () => {
  const who = blockById("who");
  const sent = sendWork(team({ stop: 1 }), { ...work, work: ["a", "b", "c"], changed: "คุยแล้ว 3 คน" }, at);
  expect(toldAbout(team({ stop: 1 }), who)).toBeNull();
  expect(toldAbout(sent, who)).toBe("ส่งแล้ว 3 ชิ้น: คุยแล้ว 3 คน");
  expect(isUntold(sent.foundation.who)).toBe(true);
  expect(isUntold(sample.foundation.who)).toBe(false);
});

it("keeps how it went apart from how sure the team is", () => {
  const full = SAMPLE_TEAMS.find((one) => one.id === "e")!;
  expect(full.foundation.used.level).toBe("seen");
  expect(outcomeOf(full, blockById("used"))).toBe("lukewarm");
  expect(outcomeOf(full, blockById("who"))).toBeNull();
});

it("keeps every word of a long note, on a card that grows and covers nothing", () => {
  const long = "ครูเกษตร เพื่อนเวรรดน้ำ รุ่นพี่ชมรมสวน เริ่มถามครูเกษตรก่อนว่าครั้งล่าสุดที่ลืมรดน้ำเกิดอะไรขึ้น".repeat(2);
  const board = [...SAMPLE_BOARDS.a];
  for (let i = 0; i < 4; i++) board.push(newNote(i % 2 ? "สั้น" : long, i, board));
  const made = board.slice(SAMPLE_BOARDS.a.length);
  expect(made[0].text).toBe(long);
  expect(made[0].height).toBeGreaterThan(made[1].height);
  for (const one of made)
    for (const other of board.filter((item) => item !== one))
      expect(one.x < other.x + other.width && other.x < one.x + one.width && one.y < other.y + other.height && other.y < one.y + one.height).toBe(false);
});

describe("booking", () => {
  const thursday = (mentorId: string): Slot => ({ at: "2027-01-21T19:00:00+07:00", kind: "evening", mentorId });
  const show = (slots: Slot[]) => slots.map((s) => `${s.at.slice(5, 10)} ${s.kind}`);

  it("offers 19:00 on ordinary days, the session on Mon, Wed and Sat, and nothing on Sunday", () => {
    expect(show(openSlots(SAMPLE_NOW, [], 3))).toEqual(["01-21 evening", "01-22 evening", "01-23 session", "01-25 session", "01-26 evening", "01-27 session"]);
  });

  it("gives each evening one team per mentor", () => {
    expect(openSlots(SAMPLE_NOW, [thursday("big")], 3)[0]).toEqual(thursday("angpao"));
    expect(openSlots(SAMPLE_NOW, [thursday("big"), thursday("angpao")], 3)[0].at).toContain("2027-01-22");
  });

  it("offers nothing in the breaks", () => {
    expect(show(openSlots("2026-12-27T20:00:00+07:00", [], 3, 9))).toEqual(["01-04 session"]);
    expect(show(openSlots("2027-01-29T20:00:00+07:00", [], 3, 5))).toEqual(["02-02 evening"]);
  });

  it("never offers a team of one a talk alone with a mentor", () => {
    expect(openSlots(SAMPLE_NOW, [], 1).every((s) => s.kind === "session")).toBe(true);
  });
});

it("queues stuck teams, then talks, then unanswered work, and leaves out the rest", () => {
  expect(mentorQueue(SAMPLE_TEAMS).map((t) => t.id)).toEqual(["c", "e", "f", "d"]);
});

it("starts a team with only an idea at stop 1, with one thing to do and nothing claimed", () => {
  const idea = SAMPLE_TEAMS.find((one) => one.id === "h")!;
  expect(nextStep(idea)).toBe("send");
  expect(focusOf(idea)).toBe(STOPS[0].seed.now);
  expect(provenStops(idea)).toEqual([]);
  expect(stopRecord(idea, 1).state).toBe("none");
  // Its story is in its first week, and every new thing comes after the last one.
  expect(clockOf(idea)).toContain("2027-01-04T21:01");
  expect(openSlots(clockOf(idea), [], idea.people.length)[0].at).toBe("2027-01-05T19:00:00+07:00");
  const sent = sendWork(idea, work, clockOf(idea));
  expect(clockOf(sent) > sent.sends[0].at).toBe(true);
});

it("never gives a result to a sample sent before there was anything to try", () => {
  const early = SAMPLE_TEAMS.flatMap((one) => one.sends).filter((one) => one.stop < FIRST_TRY);
  expect(early.length).toBeGreaterThan(0);
  for (const one of early) expect([one.reaction, one.happened]).toEqual(["none", null]);
});

it("points the sample's evidence at pieces that are on the board", () => {
  for (const { id } of MY_TEAMS) {
    const ids = new Set<string | null>([null, ...(SAMPLE_BOARDS[id] ?? []).map((item) => item.id)]);
    const own = SAMPLE_TEAMS.find((one) => one.id === id)!;
    for (const state of Object.values(own.foundation)) expect(ids.has(state.evidence?.item ?? null)).toBe(true);
  }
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
    const text = JSON.stringify([STOP_GUIDES, BLOCKS, SAMPLE_TEAMS]) + STOPS.map((s) => stopCoachPrompt(s.n, "x")).join();
    expect(text).toContain("คนที่ครอบครัวรู้จัก");
    expect(text).not.toMatch(/[\u2013\u2014]/);
  });
});
