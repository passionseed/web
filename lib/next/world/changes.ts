import type { Tool } from "../types";
import { wordsOf } from "./ours";

/** An answer that comes or goes with its own question is one change, told by the question. */
function besides(words: string[], other: string[], tool: Tool): string[] {
  const answers = tool.kind === "answers" ? tool.pairs.filter((pair) => !other.includes(pair.q)).map((pair) => pair.a) : [];
  return words.filter((word) => !other.includes(word) && !answers.includes(word));
}

/**
 * What is really different between two versions, in plain lines. A fix goes on the record as
 * this, never as what someone says they changed. Empty means nothing changed.
 */
export function changesBetween(before: Tool, after: Tool): string[] {
  const lines: string[] = [];
  if (Boolean(before.paper) !== Boolean(after.paper)) lines.push(after.paper ? "เปลี่ยนจากจอเป็นกระดาษ" : "เปลี่ยนจากกระดาษเป็นจอ");
  if (before.kind !== after.kind) return [...lines, "เปลี่ยนวิธีใช้ใหม่ทั้งชิ้น"];
  if (before.big !== after.big) lines.push(after.big ? "ทำตัวหนังสือใหญ่ขึ้น" : "ทำตัวหนังสือเล็กลง ให้เห็นครบในหน้าเดียว");
  if (before.title !== after.title) lines.push(`เปลี่ยนชื่อเป็น “${after.title}”`);

  const was = wordsOf(before).slice(1);
  const now = wordsOf(after).slice(1);
  const added = besides(now, was, after);
  const gone = besides(was, now, before);
  // The same number out as in reads as rewording.
  if (added.length && added.length === gone.length) lines.push(`เปลี่ยนคำ ${gone.length} จุด`);
  else {
    if (added.length) lines.push(added.length <= 2 ? `เพิ่ม ${added.join(" กับ ")}` : `เพิ่ม ${added.length} อย่าง`);
    if (gone.length) lines.push(gone.length <= 2 ? `เอา ${gone.join(" กับ ")} ออก` : `เอาออก ${gone.length} อย่าง`);
  }
  if (!added.length && !gone.length && was.join("|") !== now.join("|")) lines.push("เรียงลำดับใหม่");
  return lines;
}
