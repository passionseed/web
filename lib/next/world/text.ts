import type { Words, World } from "../types";

/** Characters that are invisible or flip the reading direction. */
const INVISIBLE = /[\u0000-\u001f\u007f\u200b\u200e\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g;
const LINK = /https?:|www\.|\b[a-z0-9-]+\.(com|net|org|co|io|me|app|th|link|ly|gg|xyz)\b/i;
const CONTACT = /@[a-z0-9._]{2,}|line\s*id|ไลน์\s*ไอดี|ไอดีไลน์|(?:^|\s)(?:ig|fb|tiktok)\s*[:.]/i;

/** One line of text, trimmed and capped. Never trust its length or its characters. */
export function cleanText(raw: unknown, max: number): string {
  if (typeof raw !== "string") return "";
  const text = raw.normalize("NFC").replace(INVISIBLE, " ").replace(/\s+/g, " ").trim();
  return Array.from(text).slice(0, max).join("").trim();
}

/** Why a typed line can't be sent, or null when it's fine. Links, phone numbers and handles stay out. */
export function whyNotText(text: string): string | null {
  const digits = text.replace(/[๐-๙]/g, (d) => String("๐๑๒๓๔๕๖๗๘๙".indexOf(d))).replace(/(\d)[\s.-]+(?=\d)/g, "$1");
  if (LINK.test(text)) return "ใส่ลิงก์ในนี้ไม่ได้นะ";
  if (/\d{8,}/.test(digits) || CONTACT.test(text)) return "ไม่ต้องใส่เบอร์หรือไอดีนะ ทีมงานเป็นคนนัดให้";
  return null;
}

/** Whether this person may read these words: the writer, their teammates and our team always, others once checked. */
export function canRead(words: Words | undefined, world: World, personId: string): boolean {
  if (!words) return false;
  if (words.byId === personId) return true;
  const reader = world.people.find((person) => person.id === personId);
  if (reader?.canCheck) return true;
  if (reader?.teamId && reader.teamId === world.people.find((person) => person.id === words.byId)?.teamId) return true;
  return words.checked && !words.hidden;
}

/** The text this person may see, or "" when they can't read it yet. */
export function readable(words: Words | undefined, world: World, personId: string): string {
  return words && canRead(words, world, personId) ? words.text : "";
}
