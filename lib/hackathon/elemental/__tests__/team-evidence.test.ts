/**
 * The team evidence view's redaction rule (team-evidence.ts): what a mentor
 * or problem owner may read of a team's board, and which org pages show it.
 */
import { EVIDENCE_ZONES, FRAME_TAG } from "@/lib/elemental/board/contract";
import { buildTeamFrame } from "@/lib/elemental/board/frame";
import { noteTexts } from "@/lib/elemental/board/note-text";

import {
  EVIDENCE_POLICY,
  NOTE_MAX_CHARS,
  TESTER_ZONE,
  blockIsFilled,
  buildTeamEvidence,
  evidenceElementFor,
  evidenceNoteText,
  type TeamEvidenceInput,
} from "../team-evidence";
import { EVIDENCE_COPY } from "../team-evidence-copy";
import { demoTeamEvidence } from "../team-evidence-demo";

const NOW_MS = Date.parse("2026-12-07T12:00:00Z");
const TEAM_ID = "11111111-2222-4333-8444-555555555555";
const HACK_ID = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";
const AUTHOR = "99999999-8888-4777-8666-555555555555";

/** A frame with one zone rectangle per column, laid out in a row. */
function board(notes: { id: string; zone: string; text: string; updated?: number; extra?: Record<string, unknown> }[]): unknown[] {
  const frame = {
    id: "frame-1",
    type: "frame",
    x: 0,
    y: 0,
    width: 400 * EVIDENCE_ZONES.length,
    height: 400,
    customData: { [FRAME_TAG.team]: TEAM_ID, [FRAME_TAG.label]: "water-03" },
  };
  const zones = EVIDENCE_ZONES.map((zone, i) => ({
    id: `z-${zone}`,
    type: "rectangle",
    x: i * 400,
    y: 0,
    width: 380,
    height: 380,
    frameId: "frame-1",
    customData: { zone },
  }));
  const els: unknown[] = [frame, ...zones];
  for (const n of notes) {
    const i = EVIDENCE_ZONES.indexOf(n.zone as (typeof EVIDENCE_ZONES)[number]);
    els.push(
      {
        id: n.id,
        type: "rectangle",
        x: i * 400 + 100,
        y: 100,
        width: 100,
        height: 80,
        frameId: "frame-1",
        updated: n.updated ?? NOW_MS - 3_600_000,
        customData: { createdBy: AUTHOR, updatedBy: AUTHOR, ...n.extra },
      },
      {
        id: `${n.id}-t`,
        type: "text",
        x: i * 400 + 105,
        y: 105,
        width: 90,
        height: 60,
        frameId: "frame-1",
        containerId: n.id,
        text: n.text,
        originalText: n.text,
        customData: { updatedBy: AUTHOR },
      },
    );
  }
  return els;
}

const input = (over: Partial<TeamEvidenceInput> = {}): TeamEvidenceInput => ({
  team: { id: TEAM_ID, element: "water", slot: 3, hackathonTeamId: HACK_ID },
  boardName: "Rainmakers",
  boardHidden: false,
  elements: board([]),
  testers: [],
  boardId: null,
  // Mentors see note text, so the redaction rules below have text to act on; owners see counts only.
  audience: "mentor",
  nowMs: NOW_MS,
  ...over,
});

describe("buildTeamEvidence", () => {
  it("shows the problem map first, with what the team wrote on it", () => {
    const ev = buildTeamEvidence(
      input({
        elements: board([
          { id: "m1", zone: "map", text: "ปัญหา (คนกลุ่มไหน เจออะไร): แม่ค้าขาดน้ำล้างของ", extra: { template: "ปัญหา (คนกลุ่มไหน เจออะไร): …", elementalStarter: "core" } },
          { id: "m2", zone: "map", text: "สาเหตุ: …", extra: { template: "สาเหตุ: …", elementalStarter: "cause" } },
        ]),
      }),
    );
    expect(ev.blocks[0].zone).toBe("map");
    expect(ev.blocks[0].notes.map((n) => n.text)).toEqual(["ปัญหา (คนกลุ่มไหน เจออะไร): แม่ค้าขาดน้ำล้างของ"]);
    expect(ev.filled).toBe(1);
  });

  it("returns one block per board column, in the board's order", () => {
    const ev = buildTeamEvidence(input());
    expect(ev.blocks.map((b) => b.zone)).toEqual([...EVIDENCE_ZONES]);
    expect(ev.plot).toBe("water-03");
    expect(ev.label).toBe("Rainmakers");
    expect(ev.filled).toBe(0);
  });

  it("shows the text students typed, newest first, with its edit time", () => {
    const ev = buildTeamEvidence(
      input({
        elements: board([
          { id: "n1", zone: "target", text: "แม่ค้าในตลาดนัด", updated: NOW_MS - 7_200_000 },
          { id: "n2", zone: "target", text: "คนขับวิน", updated: NOW_MS - 600_000 },
          { id: "n3", zone: "idea", text: "ถังพับได้" },
        ]),
      }),
    );
    const target = ev.blocks.find((b) => b.zone === "target")!;
    expect(target.notes).toEqual([
      { text: "คนขับวิน", updated: NOW_MS - 600_000 },
      { text: "แม่ค้าในตลาดนัด", updated: NOW_MS - 7_200_000 },
    ]);
    expect(ev.filled).toBe(2);
    expect(ev.lastEdited).toBe(NOW_MS - 600_000);
  });

  it("holds back a note that seems to hold a contact, and only counts it", () => {
    const ev = buildTeamEvidence(
      input({
        elements: board([
          { id: "n1", zone: "interview", text: "ไลน์ป้า: @auntie_line" },
          { id: "n2", zone: "interview", text: "โทร 081-234-5678 ได้เลย" },
          { id: "n3", zone: "interview", text: "ป้าซื้อน้ำแกลลอนทุกวัน" },
        ]),
      }),
    );
    const block = ev.blocks.find((b) => b.zone === "interview")!;
    expect(block.notes.map((n) => n.text)).toEqual(["ป้าซื้อน้ำแกลลอนทุกวัน"]);
    expect(block.held).toBe(2);
    expect(JSON.stringify(ev)).not.toMatch(/auntie_line|081/);
  });

  it("skips the bot's own notes (a /tester note carries 'who' and the quote)", () => {
    const ev = buildTeamEvidence(
      input({
        elements: board([
          { id: "el-x-r", zone: TESTER_ZONE, text: "ใคร: น้องเมย์ ม.5\nลองอะไร: แอป", extra: { source: "tester", card: "test" } },
        ]),
      }),
    );
    expect(ev.blocks.find((b) => b.zone === TESTER_ZONE)!.notes).toEqual([]);
    expect(JSON.stringify(ev)).not.toContain("น้องเมย์");
  });

  it("never lets authors, element ids, team ids or the board link through for an owner", () => {
    const ev = buildTeamEvidence(input({ audience: "owner", elements: board([{ id: "note-abc", zone: "problem", text: "ปัญหา" }]) }));
    const json = JSON.stringify(ev);
    for (const leak of [AUTHOR, TEAM_ID, HACK_ID, "note-abc", "frame-1", "updatedBy", "createdBy", "whiteboard"]) {
      expect(json).not.toContain(leak);
    }
    expect(ev.boardHref).toBeNull();
  });

  it("links the real board for mentors and staff only, never for owners", () => {
    expect(buildTeamEvidence(input({ boardId: "board-1", audience: "mentor" })).boardHref).toBe("/whiteboard/board-1?focus=frame-1");
    expect(buildTeamEvidence(input({ boardId: "board-1", audience: "owner" })).boardHref).toBeNull();
  });

  it("a web mentor reading a team that booked them gets the notes but no link to the live board", () => {
    const ev = buildTeamEvidence(input({ boardId: "board-1", audience: "booked_mentor", elements: board([{ id: "note-abc", zone: "problem", text: "ปัญหา" }]) }));
    expect(ev.boardHref).toBeNull();
    expect(ev.textShown).toBe(true);
  });

  it("cuts who and quote lines from every note, including /tester-shaped text with no source", () => {
    const pasted = [
      "คนที่ลอง (เป็นคนแบบไหน ไม่ใส่ชื่อ): น้องเมย์ ม.5",
      "งานหลักที่ให้ลอง: หาจุดเติมน้ำ",
      'เขาพูดว่า: "ใช้ง่าย"',
      "เราจะแก้: ปุ่มใหญ่ขึ้น",
    ].join("\n");
    const ev = buildTeamEvidence(input({ elements: board([{ id: "n1", zone: TESTER_ZONE, text: pasted }]) }));
    expect(ev.blocks.find((b) => b.zone === TESTER_ZONE)!.notes.map((n) => n.text)).toEqual(["งานหลักที่ให้ลอง: หาจุดเติมน้ำ\nเราจะแก้: ปุ่มใหญ่ขึ้น"]);
    expect(JSON.stringify(ev)).not.toMatch(/เมย์|ใช้ง่าย/);
  });

  it("holds back the contact forms piiKind misses", () => {
    const ev = buildTeamEvidence(
      input({
        elements: board([
          { id: "n1", zone: "interview", text: "ไลน์ไอดี: somchai99" },
          { id: "n2", zone: "interview", text: "เบอร์ 81 234 5678" },
          { id: "n3", zone: "interview", text: "fb สมชาย ใจดี" },
        ]),
      }),
    );
    const block = ev.blocks.find((b) => b.zone === "interview")!;
    expect(block).toMatchObject({ count: 3, held: 3, notes: [] });
    expect(JSON.stringify(ev)).not.toMatch(/somchai|234|สมชาย/);
  });

  it("reads a corrupt edit time as unknown instead of crashing", () => {
    const ev = buildTeamEvidence(input({ elements: board([{ id: "n1", zone: "target", text: "แม่ค้า", updated: 1e20 }]) }));
    expect(ev.blocks.find((b) => b.zone === "target")!.notes).toEqual([{ text: "แม่ค้า", updated: null }]);
    expect(ev.lastEdited).toBeNull();
    // And the labels never throw on a time out of Date's range.
    expect(EVIDENCE_COPY.lastEdited(1e20)).toBe("ยังไม่มีการแก้ไข");
    expect(EVIDENCE_COPY.noteTime(1e20)).toBe("");
  });

  it("shows owners and judges counts only: no note text and no /tester lines", () => {
    const ev = buildTeamEvidence(
      input({
        elements: board([
          { id: "n1", zone: "target", text: "แม่ค้า" },
          { id: "n2", zone: "target", text: "ไลน์: x" },
        ]),
        testers: [{ at: "2026-12-07T10:00:00Z", tried: "ลองถัง", changed: null }],
        audience: "owner",
      }),
    );
    expect(EVIDENCE_POLICY.owner.noteText).toBe(false);
    expect(ev.textShown).toBe(false);
    expect(ev.blocks.find((b) => b.zone === "target")!).toMatchObject({ count: 2, notes: [], held: 0, more: 0 });
    expect(ev.filled).toBe(2);
    expect(ev.testers).toEqual([]);
    expect(ev.testerCount).toBe(1);
    expect(JSON.stringify(ev)).not.toMatch(/แม่ค้า|ลองถัง/);
  });

  it("shows /tester entries as tried and changed only, newest first, PII-checked", () => {
    const testers = [
      { at: "2026-12-06T10:00:00Z", tried: "ลองแผนที่จุดเติมน้ำ", changed: "ย้ายปุ่มค้นหา" },
      { at: "2026-12-07T10:00:00Z", tried: "ทักไลน์ @someone_line", changed: null },
      { at: "2026-12-07T10:30:00Z", tried: "ไลน์ไอดี somchai99", changed: null },
      { at: "2026-12-07T11:00:00Z", tried: "ให้แม่ค้าลองถัง", changed: null, who: "ป้าสมศรี", quote: "ดีมาก" },
    ] as unknown as TeamEvidenceInput["testers"];
    const ev = buildTeamEvidence(input({ testers }));
    expect(ev.testerCount).toBe(4);
    expect(ev.testers).toEqual([
      { at: "2026-12-07T11:00:00Z", tried: "ให้แม่ค้าลองถัง", changed: null },
      { at: "2026-12-06T10:00:00Z", tried: "ลองแผนที่จุดเติมน้ำ", changed: "ย้ายปุ่มค้นหา" },
    ]);
    const json = JSON.stringify(ev);
    expect(json).not.toMatch(/สมศรี|ดีมาก|someone_line|somchai99/);
    // The test column counts as filled once a team has logged a test, in the count and the meter alike.
    expect(ev.filled).toBe(1);
    expect(ev.blocks.filter((b) => blockIsFilled(b, ev.testerCount)).map((b) => b.zone)).toEqual([TESTER_ZONE]);
    expect(ev.lastEdited).toBe(Date.parse("2026-12-07T11:00:00Z"));
  });

  it("names a team only by its public board name, else the placeholder", () => {
    expect(buildTeamEvidence(input({ boardHidden: true })).label).toMatch(/^ทีมปริศนา /);
    expect(buildTeamEvidence(input({ boardName: null })).named).toBe(false);
  });

  it("reads a fresh board (only what the frame drew, like the problem template) as empty", () => {
    const fresh = buildTeamFrame({ teamId: TEAM_ID, label: "water-03", ownerId: AUTHOR, now: NOW_MS });
    const ev = buildTeamEvidence(input({ elements: fresh }));
    expect(ev.filled).toBe(0);
    expect(ev.blocks.every((b) => b.notes.length === 0 && b.held === 0 && b.more === 0)).toBe(true);
  });

  it("shows a starter note once the team has written on it, never while it reads as its template", () => {
    const starter = { template: "ก่อน: ... หลัง: ...", elementalStarter: "change" };
    const untouched = buildTeamEvidence(input({ elements: board([{ id: "s1", zone: TESTER_ZONE, text: "ก่อน: ... หลัง: ...", extra: starter }]) }));
    expect(untouched.filled).toBe(0);
    const written = buildTeamEvidence(
      input({ elements: board([{ id: "s1", zone: TESTER_ZONE, text: "ก่อน: ถังรั่ว หลัง: ใส่ตะแกรง", extra: starter }]) }),
    );
    expect(written.blocks.find((b) => b.zone === TESTER_ZONE)!.notes.map((n) => n.text)).toEqual(["ก่อน: ถังรั่ว หลัง: ใส่ตะแกรง"]);
  });

  it("reads an empty or missing board as all-empty blocks", () => {
    const ev = buildTeamEvidence(input({ elements: [] }));
    expect(ev.blocks.every((b) => b.notes.length === 0 && b.held === 0)).toBe(true);
    expect(ev.lastEdited).toBeNull();
  });
});

describe("evidenceNoteText", () => {
  it("tidies whitespace, keeps line breaks, and cuts long notes", () => {
    expect(evidenceNoteText("  a   b \r\n\n\n\nc ")).toBe("a b\n\nc");
    expect(evidenceNoteText("   ")).toBeNull();
    const long = evidenceNoteText("ก".repeat(NOTE_MAX_CHARS + 50));
    expect(typeof long === "string" && long.length).toBe(NOTE_MAX_CHARS);
    expect(evidenceNoteText("mail me a@b.co")).toBe("held");
  });
});

describe("noteTexts", () => {
  it("reads a sticky's bound text and a text note's own text, never deleted ones", () => {
    const els = [
      { id: "s1", type: "rectangle" },
      { id: "s1-t", type: "text", containerId: "s1", text: "wrapped", originalText: "original" },
      { id: "t1", type: "text", text: "free text" },
      { id: "t2", type: "text", text: "gone", isDeleted: true },
    ];
    expect(Object.fromEntries(noteTexts(els, ["s1", "t1", "t2"]))).toEqual({ s1: "original", t1: "free text" });
  });
});

describe("evidenceElementFor (which org pages show teams)", () => {
  it("shows problem owners and judges their own element's teams", () => {
    expect(evidenceElementFor({ roles: ["owner"], element: "water" })).toBe("water");
    expect(evidenceElementFor({ roles: ["qa", "judge"], element: "fire" })).toBe("fire");
  });

  it("shows nothing to Q&A-only or Demo Day-only orgs, or without an element", () => {
    expect(evidenceElementFor({ roles: ["qa"], element: "water" })).toBeNull();
    expect(evidenceElementFor({ roles: ["demo"], element: "water" })).toBeNull();
    expect(evidenceElementFor({ roles: ["owner"], element: null })).toBeNull();
    expect(evidenceElementFor({ roles: ["owner"], element: "lava" })).toBeNull();
  });
});

describe("demoTeamEvidence", () => {
  it("goes through the real frame and redaction", () => {
    const teams = demoTeamEvidence("water");
    expect(teams.map((t) => t.plot)).toEqual(["water-01", "water-02", "water-03"]);
    expect(teams[0].filled).toBeGreaterThan(2);
    // The preview shows what owners see: counts only.
    expect(teams.every((t) => !t.textShown && t.testers.length === 0)).toBe(true);
    expect(teams[0].blocks.find((b) => b.zone === "interview")?.count).toBeGreaterThan(0);
    expect(teams[0].testerCount).toBe(2);
    expect(JSON.stringify(teams)).not.toContain("demo_line");
    expect(teams.every((t) => t.boardHref === null)).toBe(true);
    expect(teams[2].filled).toBe(0);
  });
});
