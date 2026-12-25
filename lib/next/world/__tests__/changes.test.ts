import type { Tool } from "../../types";
import { changesBetween } from "../changes";

const pair = (q: string, a: string) => ({ q, a });
const answers = (...pairs: { q: string; a: string }[]): Tool => ({ kind: "answers", title: "ถามบ่อย", big: false, pairs });

describe("what a fix really changed", () => {
  const first = answers(pair("กี่โมง", "แปดโมง"));
  it("tells a new question once, not as a question and an answer", () => {
    expect(changesBetween(first, answers(pair("กี่โมง", "แปดโมง"), pair("ลืมทำไง", "มาส่งพรุ่งนี้")))).toEqual(["เพิ่ม ลืมทำไง"]);
    expect(changesBetween(answers(pair("กี่โมง", "แปดโมง"), pair("ลืมทำไง", "มาส่งพรุ่งนี้")), first)).toEqual(["เอา ลืมทำไง ออก"]);
  });
  it("still notices an answer that was rewritten, and nothing when nothing changed", () => {
    expect(changesBetween(first, answers(pair("กี่โมง", "เก้าโมง")))).toEqual(["เปลี่ยนคำ 1 จุด"]);
    expect(changesBetween(first, answers(pair("กี่โมง", "แปดโมง")))).toEqual([]);
  });
});
