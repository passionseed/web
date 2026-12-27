// Shared bits for the live room (passionseed.org/live).
// Realtime broadcast only: no database rows. The projector screen keeps the
// words in memory and localStorage, and re-sends the current prompt to any
// phone that joins.

export const LIVE_CHANNEL = "elemental-live-2026-12-10";

export const REACTIONS = ["🔥", "💧", "🌍", "💨", "✨", "❤️", "👏", "😂"] as const;

export type LiveState = { prompt: string; open: boolean; round: number };
export type WordMsg = { id: string; nick: string; text: string; round: number };
export type ReactMsg = { nick: string; e: string };

const BLOCK_EXACT = ["หี", "ควย", "เย็ด", "สัส", "เหี้ย", "ส้นตีน", "แตด", "จู๋", "หำ"];
const BLOCK_SUB = ["fuck", "shit", "bitch", "dick", "pussy", "cunt", "porn", "เย็ด", "ควย", "เหี้ย"];

export function cleanText(raw: string, max = 28): string {
  return raw.replace(/\s+/g, " ").trim().slice(0, max);
}

export function isBlocked(t: string): boolean {
  const s = t
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\p{Cf}\s.\-_*·,!?'"~]/gu, "");
  if (BLOCK_EXACT.includes(s)) return true;
  return BLOCK_SUB.some((b) => s.includes(b));
}

export function wordKey(t: string): string {
  return t.toLowerCase().replace(/\s+/g, " ").trim();
}

export const QUESTIONS = [
  "มั่นใจแค่ไหนว่าจะชนะ? ตอบเป็น % (0 ถึง 100)",
  "ใส่ชื่อเล่น แล้วบอก 1 คำ: ตอนนี้รู้สึกยังไง",
  "1 คำ ที่อธิบาย 5 วันของคุณ",
  "ช่วงไหนยากที่สุดใน 5 วันนี้",
  "บทเรียนไหนโดนใจที่สุด",
  "หลังจากนี้ อยากทำอะไรต่อ",
  "อยากขอบคุณใคร 1 คน",
];
