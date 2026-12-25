import type { NeedKind, Sketch, Tool } from "../types";
import type { Setting } from "./content";

/**
 * The buttons an owner, a team or our team answers with. They are our own words,
 * so the other side sees them at once. Anything typed beside them waits to be read.
 * All DRAFT until Big has read them.
 */
export interface Reason {
  id: string;
  text: string;
}

type Form = NonNullable<Sketch["form"]>;

const NOT_HOW: Reason = { id: "not-how", text: "ที่นี่ไม่ได้ทำงานแบบนี้" };

/** Why an idea can't work here. A screen fails for other reasons than a sheet of paper. */
const SKETCH_WHY: Record<Form, Reason[]> = {
  screen: [
    { id: "too-slow", text: "ช่วงยุ่งไม่มีเวลากด" },
    { id: "too-small", text: "ตัวหนังสือเล็ก มองไม่เห็น" },
    { id: "hands", text: "มือเปื้อน มือไม่ว่าง" },
    NOT_HOW,
    { id: "others", text: "คนอื่นที่นี่ใช้ไม่เป็น" },
  ],
  paper: [
    { id: "wet", text: "กระดาษเปียก ขาดง่าย" },
    { id: "lost", text: "เดี๋ยวก็หาย หาไม่เจอ" },
    { id: "too-slow", text: "ช่วงยุ่งไม่มีเวลาหยิบมาดู" },
    NOT_HOW,
    { id: "others", text: "คนอื่นที่นี่ไม่อ่านกระดาษ" },
  ],
};

export const sketchWhy = (form: Form = "screen"): Reason[] => SKETCH_WHY[form];

type Choice = "keep" | "fix" | "stop";
const DECIDE_WHY: Record<Choice, Reason[]> = {
  keep: [
    { id: "fewer", text: "เจอน้อยลงจริง" },
    { id: "faster", text: "งานเร็วขึ้น" },
    { id: "others-can", text: "คนอื่นที่นี่ก็ใช้ได้" },
    { id: "calmer", text: "สบายใจขึ้น ไม่ต้องคอยจำ" },
  ],
  fix: [
    { id: "slow", text: "ตอนยุ่งใช้ไม่ทัน" },
    { id: "small", text: "ตัวหนังสือเล็กไป" },
    { id: "missing", text: "ขาดไปอย่างหนึ่ง" },
    { id: "confusing", text: "มีจุดที่กดแล้วงง" },
  ],
  stop: [
    { id: "no-change", text: "ใช้แล้วไม่ต่างจากเดิม" },
    { id: "old-way", text: "วิธีเดิมง่ายกว่า" },
    { id: "gone", text: "เรื่องนี้ไม่ค่อยเจอแล้ว" },
    { id: "no-time", text: "ไม่มีเวลาลองต่อ" },
  ],
};
/** Nobody presses a sheet of paper. Only things a team can change are here. */
const FIX_PAPER: Reason[] = [
  { id: "slow", text: "ตอนยุ่งใช้ไม่ทัน" },
  { id: "small", text: "ตัวหนังสือเล็กไป" },
  { id: "missing", text: "ขาดไปอย่างหนึ่ง" },
  { id: "confusing", text: "อ่านแล้วงงอยู่จุดหนึ่ง" },
];

export const decideWhy = (choice: Choice, tool?: Tool): Reason[] => (choice === "fix" && tool?.paper ? FIX_PAPER : DECIDE_WHY[choice]);

/** Said before day 1, so nobody moves the line afterwards. Halving can only be seen over several counted days. */
export const TRIAL_LINES: Reason[] = [
  { id: "busy", text: "ถ้าตอนยุ่งยังหยิบมาใช้ จะใช้ต่อ" },
  { id: "others", text: "ถ้าคนอื่นที่นี่ใช้ได้ด้วย จะใช้ต่อ" },
  { id: "faster", text: "ถ้าใช้แล้วไม่ช้ากว่าเดิม จะใช้ต่อ" },
];
const HALF: Reason = { id: "half", text: "ถ้าเจอน้อยลงครึ่งหนึ่ง จะใช้ต่อ" };

export function trialLines(days: number): Reason[] {
  return days >= 5 ? [HALF, ...TRIAL_LINES] : TRIAL_LINES;
}

export const DECLINE_WHY: Reason[] = [
  { id: "busy", text: "ช่วงนี้ยุ่งมาก" },
  { id: "solved", text: "เรื่องนี้แก้ได้แล้ว" },
  { id: "none", text: "ขอไม่บอกเหตุผล" },
];

/** What our team makes sure of before anyone meets. Every one must be ticked. */
export const CHECK_ITEMS: Reason[] = [
  { id: "place", text: "ที่นัดเป็นที่เปิด มีคนอื่นอยู่ และอยู่ในเวลาทำการ" },
  { id: "together", text: "ไปอย่างน้อย 2 คน และมีพี่ทีมงานไปด้วย" },
  { id: "parents", text: "ที่บ้านของทุกคนรู้แล้ว ว่าไปไหน กี่โมง กลับยังไง" },
  { id: "contact", text: "คุยผ่านกลุ่มที่มีทีมงานอยู่ ไม่แลกเบอร์หรือไลน์ส่วนตัว" },
  { id: "words", text: "อ่านข้อความแล้ว ไม่มีชื่อ เบอร์ หรือข้อมูลของลูกค้า" },
];

/** In a school, everything goes through a teacher first. */
const TEACHER_FIRST: Reason = { id: "teacher", text: "ครูที่ดูแลรู้เรื่องแล้ว และตกลงให้เข้ามา" };

export function checkItemsFor(setting: Setting): Reason[] {
  return setting === "school" ? [TEACHER_FIRST, ...CHECK_ITEMS] : CHECK_ITEMS;
}

export const HOLD_WHY: Reason[] = [
  { id: "time", text: "เวลานี้ไม่เหมาะ ขอเปลี่ยนเวลา" },
  { id: "people", text: "คนที่จะไปยังไม่ครบ 2 คน" },
  { id: "home", text: "รอที่บ้านตอบก่อน" },
  { id: "words", text: "ข้อความมีข้อมูลส่วนตัว ขอเขียนใหม่" },
];

export const textOf = (reasons: Reason[], id: string): string => reasons.find((reason) => reason.id === id)?.text ?? "";

/** Why a team wants this one. */
export const WHY_THIS: Reason[] = [
  { id: "seen", text: "เคยเจอเรื่องแบบนี้กับตัว" },
  { id: "real", text: "อยากทำของที่มีคนใช้จริงทุกวัน" },
  { id: "small", text: "คิดว่าเริ่มจากของเล็กๆ ได้เลย" },
  { id: "curious", text: "อยากรู้ว่าจริงๆ แล้วติดตรงไหน" },
];

/** What a team must have done first, said as something they did, never as a level. */
export const NEED_WORDS: Record<NeedKind, string> = {
  "talked-first": "ไปคุยกับเจ้าของเรื่องก่อนลงมือทำ",
  "handed-over": "ส่งของให้คนใช้จริง",
  "fixed-after-feedback": "แก้ของตามที่คนใช้บอก",
  "partner-decided": "ให้เจ้าของเรื่องลองใช้แล้วตัดสินใจ",
  kept: "ทำของที่เจ้าของเรื่องใช้ต่อ",
};
