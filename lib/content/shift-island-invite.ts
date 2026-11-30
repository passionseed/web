/**
 * Copy for the SHIFT Island invite page: the bottle on the shore, the letter
 * inside it, the seal that RSVPs and the ticket that follows. Season name,
 * dates and stage names come from `shift-island.ts`, never typed here.
 */

import { formatThaiDate } from "@/lib/content/shift-cohort";
import {
  ISLAND_SEASON,
  ISLAND_STAGES,
  islandSeasonExtended,
  islandSeasonPhase,
} from "@/lib/content/shift-island";

export const PROLOGUE = [
  "7 วันของ SHIFT จบลง โปรเจกต์จริงหนึ่งชิ้นอยู่ในมือเรา",
  "หลายโปรเจกต์หยุดอยู่ตรงนั้น ไม่ใช่เพราะไม่ดี แต่เพราะไม่มีใครสร้างต่อไปด้วยกัน",
  "เลยมีเกาะแห่งหนึ่ง ที่ทุกโปรเจกต์คือต้นไม้ และต้นไม้ยังโตต่อหลังวันที่ 7",
  "ทุกแปลงคือโปรเจกต์ของใครสักคน ต้นไม้โตเมื่อพี่เลี้ยงเห็นงานที่ทำจริง",
  "ซีซันนี้ เกาะเปิดด้วยเทศกาล และมีขวดใบหนึ่งลอยมาเกยฝั่งถึงเรา",
] as const;

/** Tag on the prologue's island picture: a sample, never a real island map. */
export const PROLOGUE_SAMPLE_TAG = "ภาพตัวอย่าง";

export const SHORE = {
  hint: "แตะขวดเพื่อเปิด",
  skip: "ข้าม",
  next: "ต่อ",
} as const;

/**
 * Behind the letter is the beach where the bottle landed, and a ship waiting
 * offshore. The letter folds away to show it, and opens again.
 */
export const FOLD = {
  close: "พับจดหมาย",
  open: "เปิดจดหมาย",
} as const;

export const LETTER_CHAPTERS: readonly {
  id: "island" | "tree" | "festival" | "rules";
  title: string;
  body: string;
}[] = [
  {
    id: "island",
    title: "ถึงคนที่เคยผ่าน SHIFT",
    body: "เกาะนี้มีไว้ให้โปรเจกต์ที่ยังไม่อยากหยุด หนึ่งโปรเจกต์คือต้นไม้หนึ่งต้น และมันโตเมื่อพี่เลี้ยงยืนยันงานที่ทำจริงเท่านั้น",
  },
  {
    id: "tree",
    title: "ต้นไม้ของเรา",
    body: `เริ่มจากแปลงว่าง แล้วโตขึ้นทีละขั้น ${ISLAND_STAGES.length - 1} ขั้นจนผลิดอก ทำเควสต์ไหนก่อนก็ได้`,
  },
  {
    id: "festival",
    title: `เทศกาลเปิดเกาะ ${ISLAND_SEASON.name}`,
    body: "ช่วงเปิดเกาะ ทุกคนลงแปลงพร้อมกัน ช่วยกัน และดูต้นไม้ของกันและกันโต",
  },
  {
    id: "rules",
    title: "กติกาบนเกาะ",
    body: "พักได้ ต้นไม้ไม่เหี่ยว ทุกอย่างคุยกันในห้องที่ทุกคนเห็น ไม่มีห้องลับ",
  },
];

export const SEAL = {
  press: "กดตราประทับเพื่อตอบรับ",
  signIn: "เข้าสู่ระบบเพื่อตอบรับ",
  notAlumni:
    "การตอบรับเปิดให้คนที่จบ SHIFT แล้ว ถ้ายังไม่เคยเข้า SHIFT เริ่มได้ที่นี่",
  applyCta: "สมัคร SHIFT",
  alumniHint: "เคยผ่าน SHIFT แล้ว? ใส่ชื่อเล่นกับรุ่นก่อน แล้วกลับมาตอบรับ",
  alumniCta: "ยืนยันศิษย์เก่า",
  pending: "กำลังประทับ...",
  error: "ประทับไม่ติด ลองกดอีกครั้ง",
  closed: "ซีซันนี้ปิดรับแล้ว ต้นไม้ทุกต้นยังอยู่บนเกาะ",
} as const;

export const TICKET = {
  heading: "เจอกันบนเกาะ",
  discordCta: "เข้าห้องเกาะใน Discord",
  noDiscord: "ลิงก์ห้องเกาะจะส่งในกลุ่มรุ่นของเรา",
  pendingDiscord: "ทีมจะยืนยันว่าเราผ่าน SHIFT แล้ว จากนั้นส่งลิงก์ห้องเกาะให้ในกลุ่มรุ่น",
} as const;

/**
 * DRAFT: under the ticket, for someone who has RSVPed but cannot open the
 * game on this page yet (lib/shift/islandEntry.ts). Same address: once they
 * can, /shift/island shows the island itself and its story picks up from
 * this ticket.
 */
export const ISLAND_DOOR = {
  /** Signed in without Discord: the island checks the SHIFT server's role. */
  discord: "เกาะบนเว็บเปิดด้วยบัญชี Discord ที่อยู่ในเซิร์ฟเวอร์ SHIFT",
  discordCta: "เข้าเกาะด้วย Discord",
  /** In Discord, but no SHIFT high role yet (staff grant it after the RSVP). */
  waiting: "ตั๋วบันทึกไว้แล้ว ทีมงานจะให้บทบาท SHIFT high ใน Discord แล้วหน้านี้จะพาเข้าเกาะเลย",
  /** Under the seal, signed out: a player already on the island goes straight in. */
  returning: "อยู่บนเกาะแล้ว? เข้าด้วย Discord ได้เลย",
  /** The game is off (before launch, or down for a moment). */
  closed: "ตั๋วบันทึกไว้แล้ว เกาะบนเว็บยังเข้าไม่ได้ตอนนี้ กลับมาที่หน้านี้อีกครั้งได้เลย",
} as const;

const DAY_MS = 24 * 3600 * 1000;

/**
 * Whole days from today (Bangkok) to kickoff. Zero on kickoff day, negative
 * after it. Same Bangkok day as `islandSeasonPhase`.
 */
export function daysUntilKickoff(now: Date = new Date()): number {
  const today = new Date(now.getTime() + 7 * 3600 * 1000)
    .toISOString()
    .slice(0, 10);
  return Math.round(
    (Date.parse(ISLAND_SEASON.kickoff) - Date.parse(today)) / DAY_MS,
  );
}

/** The festival in one line, true on the day it is read. */
export function festivalLine(now: Date = new Date()): string {
  const kickoff = formatThaiDate(ISLAND_SEASON.kickoff, false);
  const lastDay = formatThaiDate(ISLAND_SEASON.lastDay, false);
  const phase = islandSeasonPhase(now);
  if (phase === "after") {
    return `${ISLAND_SEASON.name} จบแล้ว ต้นไม้ทุกต้นยังอยู่บนเกาะ`;
  }
  const days = daysUntilKickoff(now);
  // islandSeasonPhase says "running" on kickoff day itself.
  if (days === 0) return `เทศกาลเปิดเกาะเริ่มวันนี้ ถึง ${lastDay}`;
  if (phase === "before") {
    return `เทศกาลเปิดเกาะเริ่มในอีก ${days} วัน ${kickoff} ถึง ${lastDay}`;
  }
  // The extra week after the first last day: more time, never "over" (Thai reviewed 2026-11-30).
  if (islandSeasonExtended(now)) return `เกาะเปิดต่ออีกหนึ่งสัปดาห์ ทำเควสต์ต่อได้ถึง ${lastDay}`;
  return `เทศกาลเปิดอยู่ตอนนี้ ถึง ${lastDay}`;
}
