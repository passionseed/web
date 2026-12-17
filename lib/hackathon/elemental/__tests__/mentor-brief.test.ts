import type { EvidenceBlock } from "../team-evidence";
import { buildMentorBrief, noteLines } from "../mentor-brief";

const block = (zone: EvidenceBlock["zone"], count: number): EvidenceBlock => ({
  zone,
  count,
  notes: Array.from({ length: count }, () => ({ text: "x", updated: null })),
  more: 0,
  held: 0,
  updated: null,
});

describe("the mentor's team brief", () => {
  test("a note becomes labelled lines, without the blanks the team left", () => {
    expect(noteLines("กลุ่มคน: แม่ค้าในตลาด\nต้องทำอะไร: …\nติดที่: จดยอดขายไม่ทัน\nตอนนี้แก้ด้วย:\nเขาพูดว่า: \"…\"")).toEqual([
      { label: "กลุ่มคน", value: "แม่ค้าในตลาด" },
      { label: "ติดที่", value: "จดยอดขายไม่ทัน" },
    ]);
  });

  test("free text and links stay whole lines", () => {
    expect(noteLines("ลองแล้วสับสนตรงปุ่ม\n\nhttps://example.org/proto\n…")).toEqual([
      { label: null, value: "ลองแล้วสับสนตรงปุ่ม" },
      { label: null, value: "https://example.org/proto" },
    ]);
  });

  test("steps follow the board, the first empty one is where the team is, and /tester entries fill the test step", () => {
    const blocks = [block("map", 2), block("target", 1), block("interview", 0), block("problem", 1), block("idea", 0), block("test", 0), block("pitch", 0)];
    const brief = buildMentorBrief({ blocks, testerCount: 2 });
    expect(brief.steps.map((s) => s.filled)).toEqual([true, true, false, true, false, true, false]);
    expect(brief.done).toBe(4);
    expect(brief.next?.zone).toBe("interview");
    expect(brief.steps[5].count).toBe(2);
    expect(brief.focus.map((b) => b.zone)).toEqual(["problem", "idea"]);
    expect(brief.rest.map((b) => b.zone)).toEqual(["map", "target", "interview", "test", "pitch"]);
  });

  test("a full board has no next step", () => {
    const zones = ["map", "target", "interview", "problem", "idea", "test", "pitch"] as const;
    expect(buildMentorBrief({ blocks: zones.map((z) => block(z, 1)), testerCount: 0 }).next).toBeNull();
  });
});
