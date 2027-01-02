import { BLOCKS } from "@/lib/content/shift-high/blocks";
import { WHO_TO_MEET_LINE } from "@/lib/content/shift-high/safety";
import { STOP_GUIDES } from "@/lib/content/shift-high/stop-guide";
import { STOPS } from "@/lib/content/shift-high/stops";

/**
 * The ถาม AI prompt for one stop, reworked from PR #800 for the 7 stops. It carries the team's goal
 * and the stop's checks, never names. The AI teaches and asks; it never writes the team's answer. DRAFT.
 */
export function stopCoachPrompt(n: number, goal: string): string {
  const stop = STOPS[n - 1];
  const weak = BLOCKS.filter((block) => block.stop === n).map((block) => `- ${block.name}: ${block.weak}`);
  return [
    "ฉันเป็นนักเรียนมัธยมในโครงการ SHIFT High กำลังทำโปรเจกต์แก้ปัญหาให้คนจริงกับทีม",
    `โปรเจกต์ของทีม: ${goal}`,
    `ตอนนี้ทีมทำสถานี ${stop.n}: "${stop.question}"`,
    `สถานีนี้ผ่านเมื่อ:\n${stop.checks.map((check) => `- ${check}`).join("\n")}`,
    ...(weak.length > 0 ? [`สัญญาณว่าทีมยังเดาอยู่ ช่วยถามให้ฉันเช็กว่าทีมเป็นแบบนี้ไหม:\n${weak.join("\n")}`] : []),
    `ช่วยสอน${STOP_GUIDES[n].teach}ให้ฉันเข้าใจใน 5 นาที แล้วถามฉันทีละข้อเรื่องโปรเจกต์ของทีมเอง ให้ฉันตอบเองทุกข้อ คุณแค่ชี้ว่ายังขาดหลักฐานอะไร`,
    WHO_TO_MEET_LINE,
    "ตอบเป็นภาษาไทย สั้นๆ ทีละขั้น และรอฉันตอบก่อนไปต่อ ห้ามเขียนคำตอบหรือทำงานแทนฉัน ถ้าฉันขอให้ทำให้ ให้ถามกลับจนฉันคิดเองได้",
  ].join("\n\n");
}
