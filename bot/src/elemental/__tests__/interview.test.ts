/**
 * @jest-environment node
 */
import { Routes } from "discord.js";

import { BOARD_COPY } from "../../../../lib/elemental/board/copy";
import { buildNote, NOTE_COLORS } from "../../../../lib/elemental/canvas";
import { defaultNoteText, type CanvasTarget } from "../canvasWrite";
import type { ElementalRuntime } from "../context";
import { CANVAS } from "../copy/canvas";
import { INTERVIEW, INTERVIEW_FIELDS, interviewNoteText } from "../copy/interview";
import { TESTER } from "../copy/tester";
import { addInterviewButton, canvasUrl, pinBody } from "../features/canvas";
import { checkInterview, feature, interviewModal, problemText, savedContent, type InterviewAdded } from "../features/interview";
import { parseCid } from "../ids";
import { INTERVIEW_ACTIONS, INTERVIEW_OPEN_ID } from "../interviewButton";
import { FEATURES } from "../registry";

// Fixture ids only: no real guild, user, channel or board.
const BOT = "200000000000000099";
const CHANNEL = "400000000000000001";
const BOARD = "11111111-1111-4111-8111-111111111111";
const FRAME = "el-team-abc";
const URL = canvasUrl(BOARD, FRAME);

const empty = { who: "", last: "", fix: "", cost: "", quote: "" };
const filled = { who: "แม่ค้าตลาดนัด", last: "เมื่อวานตอนเย็น", fix: "จดลงสมุด", cost: "เสียเวลาวันละชั่วโมง", quote: "อยากให้ง่ายกว่านี้" };

describe("interview copy", () => {
  it("takes its labels from the board's interview starter, in order", () => {
    const lines = BOARD_COPY.columns.interview.note.split("\n");
    INTERVIEW_FIELDS.forEach((field, n) => expect(lines[n].startsWith(interviewNoteText({}).split("\n")[n].replace(/: .*$/, ""))).toBe(true));
    expect(INTERVIEW.labels.who).toBe("คนที่คุย (กลุ่มไหน อาชีพอะไร ไม่ใส่ชื่อ)");
    expect(INTERVIEW.labels.quote).toBe("เขาพูดว่า (ไม่ใส่ก็ได้)");
    for (const label of Object.values(INTERVIEW.labels)) expect(label.length).toBeLessThanOrEqual(45);
    expect(INTERVIEW.modalTitle.length).toBeLessThanOrEqual(45);
  });

  it("an empty note is exactly the board's starter note", () => {
    expect(interviewNoteText({})).toBe(BOARD_COPY.columns.interview.note);
  });

  it("fills the lines and keeps … for blanks", () => {
    expect(interviewNoteText({ who: "แม่ค้า", last: "เมื่อวาน" }).split("\n")).toEqual([
      "คนที่คุย (กลุ่มไหน อาชีพอะไร ไม่ใส่ชื่อ): แม่ค้า",
      "ครั้งล่าสุดที่เจอปัญหา: เมื่อวาน",
      "ตอนนี้แก้ยังไง: …",
      "วิธีนี้ยุ่งยาก เสียเวลา หรือเสียเงินแค่ไหน: …",
      'เขาพูดว่า: "…"',
    ]);
  });

  it("has no em dash in Thai copy", () => {
    expect(JSON.stringify(INTERVIEW)).not.toContain("—");
  });
});

describe("interview checks (as /tester)", () => {
  it("needs who and the last time", () => {
    expect(checkInterview({ ...empty, last: "x" })).toEqual({ field: "who", problem: "missing" });
    expect(checkInterview({ ...empty, who: "x" })).toEqual({ field: "last", problem: "missing" });
    expect(checkInterview({ ...empty, who: "x", last: "y" })).toBeNull();
  });

  it("caps lengths", () => {
    expect(checkInterview({ ...filled, who: "ก".repeat(81) })).toEqual({ field: "who", problem: "too_long" });
    expect(checkInterview({ ...filled, cost: "ก".repeat(201) })).toEqual({ field: "cost", problem: "too_long" });
  });

  it("refuses contacts in any field, naming the field and never the text", () => {
    const p = checkInterview({ ...filled, quote: "ทักมาที่ 0812345678" });
    expect(p).toEqual({ field: "quote", problem: "pii" });
    const text = problemText(p!);
    expect(text).toBe(TESTER.pii(INTERVIEW.fieldNames.quote));
    expect(text).not.toContain("0812345678");
  });
});

describe("the form", () => {
  it("has five inputs with the starter labels, and keeps a draft", () => {
    const json = interviewModal({ who: "แม่ค้า" }).toJSON() as unknown as { custom_id: string; title: string; components: unknown[] };
    expect(parseCid(json.custom_id)).toEqual({ action: INTERVIEW_ACTIONS.add, args: [] });
    expect(json.title).toBe(INTERVIEW.modalTitle);
    const text = JSON.stringify(json);
    for (const field of INTERVIEW_FIELDS) expect(text).toContain(`"custom_id":"${field}"`);
    expect(text).toContain("แม่ค้า");
    // Discord refuses a modal with more than 5 top-level components (50035), so no note above the inputs.
    expect(json.components).toHaveLength(5);
    expect(text).not.toContain(BOARD_COPY.columns.interview.line);
  });

  it("is routed by custom id, so the button survives a restart", () => {
    expect(Object.keys(feature.actions ?? {}).sort()).toEqual(Object.values(INTERVIEW_ACTIONS).sort());
    expect(FEATURES.some((f) => f.name === "interview")).toBe(true);
    expect(parseCid(INTERVIEW_OPEN_ID)).toEqual({ action: "ivopen", args: [] });
  });
});

describe("the reply", () => {
  const added: InterviewAdded = { id: BOARD, team_id: BOARD, slot: 3, repeated: false, canvas_linked: true, board_id: BOARD, frame_id: FRAME };
  it("says saved, the canvas line and the board link", () => {
    expect(savedContent(added, TESTER.canvasWritten).split("\n")).toEqual([INTERVIEW.saved, TESTER.canvasWritten, `<${URL}>`]);
  });
  it("leaves the link out without a board", () => {
    expect(savedContent({ ...added, board_id: null }, TESTER.canvasNotLinked)).not.toContain("http");
  });
});

describe("the note", () => {
  it("is an interview sticky, yellow, built from the saved fields", () => {
    const target = { kind: "interview", fields: { who: "แม่ค้า", last: "เมื่อวาน", fix: null, cost: null, quote: null } } as unknown as CanvasTarget;
    const text = defaultNoteText(target);
    expect(text).toBe(interviewNoteText({ who: "แม่ค้า", last: "เมื่อวาน" }));
    const [rect] = buildNote({
      entryId: "abc",
      kind: "interview",
      text,
      frameId: FRAME,
      zoneBox: { x: 0, y: 0, width: 600, height: 600 },
      obstacles: [],
      afterIndex: null,
      ownerId: "owner",
      now: 1,
    });
    expect(rect.customData).toMatchObject({ card: "interview", source: "interview" });
    expect(rect.backgroundColor).toBe(NOTE_COLORS.interview);
    expect(NOTE_COLORS.interview).toBe("#ffe680");
  });
});

describe("the pin", () => {
  it("carries the button only on the team board pin with the switch on", () => {
    expect(pinBody({ url: URL, slot: 3, linkedBy: null, teamBoard: true, interviewButton: true }).components).toHaveLength(1);
    expect(pinBody({ url: URL, slot: 3, linkedBy: null, teamBoard: true }).components).toBeUndefined();
    expect(pinBody({ url: URL, slot: 3, linkedBy: null, interviewButton: true }).components).toBeUndefined();
  });

  function fakeRt(messages: { id: string; content: string; author: { id: string }; components?: unknown }[]) {
    const get = jest.fn(async () => ({ items: messages.map((message) => ({ message })) }));
    const patch = jest.fn(async () => ({}));
    const rt = { client: { user: { id: BOT }, rest: { get, patch } } } as unknown as ElementalRuntime;
    return { rt, get, patch };
  }

  const boardPin = CANVAS.pinPost({ slot: 3, url: URL, who: null, teamBoard: true });

  it("adds the button to an old team board pin once, and to nothing else", async () => {
    const { rt, get, patch } = fakeRt([
      { id: "500000000000000001", content: boardPin, author: { id: BOT } },
      { id: "500000000000000002", content: CANVAS.pinPost({ slot: 3, url: URL, who: null }), author: { id: BOT } },
      { id: "500000000000000003", content: boardPin, author: { id: "200000000000000001" } },
    ]);
    expect(await addInterviewButton(rt, CHANNEL)).toBe(1);
    expect(patch).toHaveBeenCalledWith(Routes.channelMessage(CHANNEL, "500000000000000001"), expect.objectContaining({ body: expect.anything() }));
    expect(await addInterviewButton(rt, CHANNEL)).toBe(0);
    expect(get).toHaveBeenCalledTimes(1);
  });

  it("leaves a pin that already has it", async () => {
    const { rt, patch } = fakeRt([
      { id: "500000000000000001", content: boardPin, author: { id: BOT }, components: [{ components: [{ custom_id: INTERVIEW_OPEN_ID }] }] },
    ]);
    expect(await addInterviewButton(rt, CHANNEL)).toBe(0);
    expect(patch).not.toHaveBeenCalled();
  });
});
