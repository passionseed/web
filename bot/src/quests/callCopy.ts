/**
 * Words for the 18:50 campfire call in #island-news (call.ts), the evening
 * guest on the round messages (rounds.ts) and the guest's private answer
 * (handlers/rounds.ts rd_guest). Thai reviewed by three models, 2026-11-18
 * (Gemini drafts, Claude proofreads standing in for Cursor, Codex checks the logic).
 *
 * House rules, checked by call.test.ts: no em or en dashes, never น้องๆ or
 * เด็กๆ, no streak wording, no "you missed" (พลาด, ยังไม่ได้), nothing about
 * yesterday, other students or how many nights anyone came, no coins, never
 * anyone's minutes, and no promise that a later night may break ("พรุ่งนี้").
 * The call never names a student; counts of people are floored at
 * PEOPLE_FLOOR and count everyone at the fire (staff too). Who counts for the
 * guest: anyone who sits at the fire during its rest (19:25 to 19:30). The
 * count of teams that got a look always shows once the night is settled
 * (founder decision, 2026-11-18), never which team; each student checks their
 * own team privately. A look never grows a tree, and the copy says so. 1 ทุ่ม
 * is 19:00, 3 ทุ่ม 21:00.
 *
 * Staff at the fire are the guest (founder decision, later on 2026-11-18):
 * when the founder or a mentor sits at the fire during the guest's rest, the
 * night's guest is them (STAFF_GUEST), named by their display names (adults:
 * they may be shown; up to two). Students are never named. Their lines never
 * promise the staff stay (they may leave), and their gift never reads like a
 * mentor's approval: every team at the fire rolls the same, by luck.
 */
import { FOCUS_MINUTES, REST_MINUTES } from "@/lib/shift-island/rounds-rules";

import { safePost } from "./copy";
import { thaiDay } from "./digestCopy";
import { PEOPLE_FLOOR } from "./newsCopy";

/** The evening guests of the rotation, in the database's order (shift_quest__guest_of). */
export const GUEST_KEYS = ["boat", "gull", "fireflies", "turtle"] as const;
export type RotationGuestKey = (typeof GUEST_KEYS)[number];
/**
 * The guest of a staff night: the founder or a mentor (an admin or reviewer
 * member) sat at the fire during the guest's rest (shift_quest__guest_seen).
 * Its looks are lib/shift-island/tree-style.ts TREE_ITEMS with guest "mentor".
 */
export const STAFF_GUEST = "mentor";
export type GuestKey = RotationGuestKey | typeof STAFF_GUEST;

/** At most this many staff are named as the night's guest (the database keeps two). */
export const STAFF_NAMES_SHOWN = 2;
/** A staff name in a message: Discord's display name limit. */
const STAFF_NAME_MAX = 32;

export interface Guest {
  emoji: string;
  /** The guest's name, used inside sentences ("เรือเร่ทิ้งของไว้ให้ 3 ทีม"). */
  name: string;
  /** A person's display name (a staff night): set off by spaces inside a Thai sentence ("คืนนี้ Ann มาเป็นแขก"). */
  person: boolean;
  /** The call's title once the guest is here. */
  here: string;
  /** The arrival, on the first rest's round message and in the call. */
  arrive: string;
  /** In the call under its title, when it differs from the arrival (a staff night: the title already names them). */
  brought?: string;
  /** On the round messages after the first rest, while the guest stays. */
  still: string;
}

/**
 * Real island creatures and a trader's boat from the lore
 * (docs/designs/shift-high-island-lore.md): no magic. Each brings two looks
 * of its own (lib/shift-island/tree-style.ts TREE_ITEMS, guest). The only
 * people who are ever a guest are staff, on their own night (staffGuest).
 */
export const GUESTS: Record<RotationGuestKey, Guest> = {
  boat: {
    emoji: "⛵",
    name: "เรือเร่",
    person: false,
    here: "⛵ เรือเร่แวะเข้าท่าแล้ว",
    arrive: "⛵ เรือเร่ลำเล็กแวะเข้าท่า คนเรือยกลังไม้ที่ใส่ของจากทะเลไกลมาวางไว้ข้างกองไฟ",
    still: "⛵ เรือเร่ยังจอดอยู่ที่ท่า",
  },
  gull: {
    emoji: "🪶",
    name: "นกนางนวล",
    person: false,
    here: "🪶 นกนางนวลร่อนลงข้างกองไฟแล้ว",
    arrive: "🪶 นกนางนวลตัวหนึ่งร่อนลงข้างกองไฟ ในปากคาบของที่เก็บจากชายหาดมาเต็มคำ",
    still: "🪶 นกนางนวลยังเกาะอยู่ข้างกองไฟ",
  },
  fireflies: {
    emoji: "✨",
    name: "หิ่งห้อย",
    person: false,
    here: "✨ หิ่งห้อยมาวนรอบกองไฟแล้ว",
    arrive: "✨ หิ่งห้อยฝูงหนึ่งบินออกจากพุ่มไม้หลังลาน ลอยวนส่องแสงอยู่รอบกองไฟ",
    still: "✨ หิ่งห้อยยังวนอยู่รอบกองไฟ",
  },
  turtle: {
    emoji: "🐢",
    name: "เต่าทะเล",
    person: false,
    here: "🐢 เต่าทะเลขึ้นหาดมาแล้ว",
    arrive: "🐢 เต่าทะเลค่อยๆ คลานขึ้นหาดใต้แสงจันทร์ ห่างกองไฟไปไม่ไกล ตามรอยบนทรายมีของเล็กๆ ที่ทะเลพัดมา",
    still: "🐢 เต่าทะเลยังนอนพักอยู่ริมหาด",
  },
};

export function isGuestKey(value: unknown): value is GuestKey {
  return typeof value === "string" && (value === STAFF_GUEST || (GUEST_KEYS as readonly string[]).includes(value));
}

/**
 * The staff names of a database answer (staff_names): strings with something
 * in them, at most STAFF_NAMES_SHOWN, as given. Anything else is none.
 */
export function staffNamesOf(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((n): n is string => typeof n === "string" && n.trim().length > 0)
    .slice(0, STAFF_NAMES_SHOWN);
}

/** A staff display name as a message shows it: one line, at most 32 characters, Markdown and mentions escaped. */
export function staffName(raw: string): string {
  return safePost(raw.replace(/\s+/g, " ").trim(), STAFF_NAME_MAX);
}

/** The words for a staff guest with no display name on record. */
const STAFF_UNNAMED = "พี่ทีม SHIFT";

/**
 * A staff night's guest: the staff who sat at the fire during the rest, by
 * display name (one, or "A และ B"). Never "still sitting here" (they
 * may have left), and the looks come by the same luck as every night.
 */
export function staffGuest(names: readonly string[]): Guest {
  const shown = names.map(staffName).filter((n) => n.length > 0).slice(0, STAFF_NAMES_SHOWN);
  const who = shown.length > 0 ? shown.join(" และ ") : STAFF_UNNAMED;
  const here = `🌟 คืนนี้ ${who} มาเป็นแขกที่กองไฟ`;
  const brought = "🎒 พกลุคพิเศษมาฝากด้วย ลุคนี้มีเฉพาะคืนที่พี่ทีม SHIFT มาเป็นแขก ทุกทีมที่มีคนอยู่ที่กองไฟช่วงพักได้ลุ้นเท่ากัน ทีมละครั้ง";
  return {
    emoji: "🌟",
    name: who,
    person: true,
    here,
    arrive: `${here}\n${brought}`,
    brought,
    still: `🌟 คืนนี้ ${who} แวะมาเป็นแขกที่กองไฟ`,
  };
}

/** Tonight's guest by its key: one of the rotation, or on a staff night the staff by name. */
export function guestOf(key: GuestKey, staffNames: readonly string[] = []): Guest {
  return key === STAFF_GUEST ? staffGuest(staffNames) : GUESTS[key];
}

/**
 * A sentence around the guest's name. A rotation guest's Thai name runs into
 * the words around it ("คืนนี้เรือเร่แค่แวะมา"); a person's display name is
 * set off by spaces ("คืนนี้ Ann แค่แวะมา").
 */
function named(g: Guest, before: string, after: string): string {
  if (!g.person) return `${before}${g.name}${after}`;
  const b = before && !/\s$/.test(before) ? `${before} ` : before;
  const a = after && !/^\s/.test(after) ? ` ${after}` : after;
  return `${b}${g.name}${a}`;
}

/**
 * The guest's drop, as everyone may read it once the night is settled: how
 * many teams got a look, never which (founder decision, 2026-11-18: always
 * the number). 0: nobody's team got one tonight, a warm line with no number.
 * The button answers about the presser's own team only.
 */
function dropped(g: Guest, teams: number): string {
  return teams > 0
    ? named(g, "🎁 ", `ทิ้งของไว้ให้ **${teams}** ทีม กดปุ่มด้านล่างเช็กว่าทีมคุณได้ไหม เห็นแค่คุณ`)
    : named(g, "🌙 คืนนี้", "แค่แวะมาพักข้างกองไฟ");
}

/**
 * Who counts for the guest's drop, before it is settled: anyone who sits at
 * the fire during the guest's rest (from, to: unix seconds, 19:25 and 19:30
 * Bangkok), one roll per team however many come.
 */
function sitDuring(from: number, to: number): string {
  return `🎁 ทุกทีมที่มีคนมานั่งที่กองไฟช่วงพัก <t:${from}:t> ถึง <t:${to}:t> ได้ลุ้นลุคใหม่ให้ต้นไม้ ทีมละครั้ง มากี่คนก็ลุ้นเท่ากัน`;
}

/**
 * The call in #island-news, edited through the evening: invite (18:50), lit
 * (19:00), the guest (19:25, during a season), embers (21:00).
 */
export const CALL = {
  title: "🔥 คืนนี้ 1 ทุ่ม เจอกันที่กองไฟ",
  /** One line a day, picked by the day (call.ts openerOf): never the guest, so the reveal stays a surprise. */
  openers: [
    "🪵 ฟืนกองไว้พร้อมแล้ว คืนนี้จุดไฟตอน 1 ทุ่ม",
    "🌅 ฟ้าเริ่มมืดแล้ว อีกเดี๋ยวไฟที่ลานกลางเกาะก็จะสว่างขึ้น",
    "🪶 ลมทะเลเริ่มเย็น ได้เวลาล้อมวงกันที่กองไฟ",
    "🌊 คลื่นเบาลงแล้ว คืนนี้นั่งทำงานข้างกองไฟกัน",
  ],
  invite: "หยิบงานมานั่งทำข้างๆ เพื่อนได้เลย ไม่ต้องเปิดไมค์หรือคุยก็ได้",
  /** When the first round starts, as a Discord timestamp (each reader sees their own clock). */
  round: (lit: number) =>
    `รอบแรกเริ่ม <t:${lit}:t> (<t:${lit}:R>) · โฟกัส ${FOCUS_MINUTES} นาที พัก ${REST_MINUTES} นาที · มาตอนไหนก็นั่งได้`,
  /** Before the guest arrives (a season night only): something is coming, never what. */
  teaser: (at: number) => `🔭 ไกลออกไปที่ขอบทะเลมีบางอย่างกำลังมุ่งหน้ามาทางเกาะ น่าจะถึงกองไฟตอนพักรอบแรก <t:${at}:t>`,
  /** How the drop works until it is settled: sit at the fire during the guest's rest; one roll per team, however many come. */
  drop: sitDuring,
  litTitle: "🔥 ไฟติดแล้ว",
  lit: "รอบโฟกัสแรกเริ่มแล้ว ตามเข้ามาตอนไหนก็ได้ เข้ามาแล้วลุยงานของตัวเองได้เลย",
  /** Once the night is settled: how many teams got a look (or a warm line for none). */
  dropped,
  /** While the guest stays (until 21:00). Staff may leave: their night never promises they stay. */
  stay: (g: Guest, until: number) =>
    g.person ? "ไฟยังลุกอยู่ มานั่งทำงานด้วยกันต่อได้" : `${g.name}จะอยู่ถึง <t:${until}:t> มานั่งทำงานด้วยกันต่อได้`,
  embersTitle: "🌙 กองไฟคืนนี้มอดแล้ว",
  /**
   * Never "tomorrow": the embers stay up past midnight. True while it shows:
   * a switched-off call and a SHIFT cohort week turn it into the paused note.
   */
  embers: "ปกติกองไฟเริ่มตอน 1 ทุ่ม เว้นสัปดาห์ที่มีรอบ SHIFT ห้องกองไฟเปิดอยู่ตลอด อยากนั่งทำงานตอนไหนก็เข้ามาได้",
  /**
   * The call is paused: staff switched it off (/admin feature campfire_call
   * off) or a SHIFT cohort round is in session (call.ts). The last call,
   * edited once. Never a promise of tomorrow, and no fine print (in a cohort
   * week shift-voice does count voice time, so "nobody counts your time"
   * would not hold).
   */
  offTitle: "🌙 กองไฟพักก่อน",
  off: "ช่วงนี้พักการเรียกรวมกองไฟไว้ก่อน แต่ห้องกองไฟยังเปิดตลอด แวะมานั่งทำงานเมื่อไหร่ก็ได้",
  /** Everyone at the fire now (staff too), floored: 1 or 2 could point at one person. Never a name. */
  people: (n: number) =>
    n >= PEOPLE_FLOOR ? `👥 ตอนนี้มีคนอยู่ที่กองไฟ **${n}** คน` : n > 0 ? "👥 มีคนนั่งอยู่ที่กองไฟแล้ว" : "👥 กองไฟยังว่าง มานั่งเป็นคนแรกได้",
  // DRAFT (2026-11-30, 20261130150000): time together in voice counts now, and พี่บิ๊ก or พี่เปา confirm quests.
  fine: "ไม่บังคับ · นั่งกับเพื่อนครบ 15 นาทีนับเป็นวันที่ลงมือ · ลุคไม่ทำให้ต้นไม้โต ต้นไม้โตเมื่อพี่บิ๊กหรือพี่เปายืนยันเควสต์เท่านั้น",
  /**
   * Only on a call that pinged: how to stop it, with the server setting
   * named as Thai-language Discord shows it and its English name in
   * parentheses: ตั้งค่าการแจ้งเตือน (Notification Settings) and ระงับทุกตำแหน่ง
   * @mentions (Suppress All Role @mentions). Source for the Thai labels:
   * Discord's Android app strings notification_settings and
   * form_label_suppress_roles, values-th, as copied in
   * github.com/l6t9/Lampcord (commit 2c8e7fc,
   * shared/src/commonMain/composeResources/values-th/strings.xml). The
   * current app may word it differently: check on a Thai-language phone
   * (still open after the three-model review). The labels are bold so they
   * read as names on screen. It stops every role ping in the server, not
   * only this one, and the line says so. No claim about any channel
   * setting: nothing sourced says which channel setting stops a role ping.
   */
  mute: "ไม่อยากได้รับแจ้งเตือนนี้: กดชื่อเซิร์ฟเวอร์ เข้า **ตั้งค่าการแจ้งเตือน** (Notification Settings) แล้วเปิด **ระงับทุกตำแหน่ง @mentions** (Suppress All Role @mentions) ซึ่งจะปิดการแท็กบทบาททั้งเซิร์ฟเวอร์",
  /** The issue line, also how a restarted bot finds its own call. Never the news card's "ฉบับ" or the digest's "ข่าวของ". */
  dayLine: (day: string) => `เรียกรวมกองไฟ ${thaiDay(day)}`,
  /** The private check button, on the call and the round messages once the guest is here. */
  btnCheck: "🎁 ทีมเราได้อะไรไหม",
  pictureAlt: "กองไฟบนเกาะ SHIFT",
};

/** The guest on the campfire's round messages (rounds.ts). */
export const ROUND_GUEST = {
  /** On the 19:00 focus round of a guest night. */
  teaser: "🔭 พักรอบนี้จะมีแขกแวะมาที่กองไฟ",
  /** On the guest's rest (19:25), until the night is settled: come to the fire before it ends and your team rolls. */
  sit: (to: number) => `🎁 แวะมาที่กองไฟช่วงพักก่อน <t:${to}:t> ทีมคุณได้ลุ้นลุคใหม่ ทีมละครั้ง มากี่คนก็ลุ้นเท่ากัน`,
  dropped,
  /** Never "nobody sees which team": a picked look shows on a shown team's tree (shift_quest_island_styles). */
  fine: "ทุกทีมที่มีคนนั่งที่กองไฟช่วงพักแรกได้ลุ้นเท่ากัน ทีมละครั้ง · บอทบอกแค่จำนวนทีม ไม่ประกาศว่าทีมไหนได้ · ลุคไม่ทำให้ต้นไม้โต",
};

/** The guest's private answer to 🎁 (handlers/rounds.ts rd_guest), about the presser's own team only. */
export const REVEAL = {
  wonTitle: (g: Guest) => named(g, "🎁 ", "ทิ้งของไว้ให้ทีมคุณ"),
  won: (look: string) => `ข้างในเป็น **${look}** สำหรับแต่งต้นไม้ของทีม`,
  wonWaiting: "กดรับด้านล่างได้เลย หรือใครในทีมจะกดปุ่ม 🎁 เปิดของขวัญ ก็ได้เหมือนกัน",
  wonTaken: "คนในทีมกดรับไปแล้ว ลุคนี้อยู่ที่ต้นไม้ของทีมเรียบร้อย",
  lostTitle: (g: Guest) => named(g, `${g.emoji} คืนนี้`, "แค่แวะมาทักทายทีมคุณ"),
  lost: "คืนนี้ของไม่ได้มาตกที่ทีมคุณ แขกแวะเวียนมาที่กองไฟเรื่อยๆ และพกของมาไม่ซ้ำกัน",
  fullTitle: (g: Guest) => named(g, `${g.emoji} ทีมคุณมีของจาก`, "ครบแล้ว"),
  full: (g: Guest) => named(g, "คืนนี้", "เลยแวะมาพักข้างกองไฟด้วยกัน"),
  awayTitle: (g: Guest) => named(g, `${g.emoji} `, "แวะมาที่กองไฟคืนนี้"),
  /**
   * Settled, the team never seen, and the bot could not read the room for
   * more than a minute of the rest (a restart, the gateway down): the team
   * may have sat there then, so never "away".
   */
  unseenTitle: (g: Guest) => named(g, `${g.emoji} `, "แวะมาที่กองไฟคืนนี้"),
  unseen: "คืนนี้บอทหลุดไปช่วงหนึ่งระหว่างพัก 19:25 ถึง 19:30 ถ้าทีมคุณนั่งอยู่ที่กองไฟตอนนั้นพอดี บอทอาจมองไม่เห็น ต้องขอโทษด้วยนะ แขกแวะเวียนมาเรื่อยๆ ไม่ต้องรีบ",
  /** A roll, never a promise (1 in 2): the same "ได้ลุ้น ทีมละครั้ง" as the call's rule (sitDuring). */
  away: "ทีมที่มีคนนั่งที่กองไฟช่วงพักแรกหลัง 1 ทุ่ม (19:25 ถึง 19:30) ได้ลุ้นของจากแขก ทีมละครั้ง แขกเวียนกันมาเรื่อยๆ ไม่ต้องรีบ",
  arrivingTitle: "👀 แขกกำลังวางของ",
  arriving: "ทุกทีมที่มีคนนั่งที่กองไฟช่วงพัก 19:25 ถึง 19:30 ได้ลุ้นของจากแขก ทีมละครั้ง รอกดดูผลอีกทีหลัง 19:30 ได้เลย",
  /** Settled, but the bot never read the room during the guest's rest (it was away): no team got anything, never "your team was not there". */
  quietTitle: (g: Guest) => named(g, `${g.emoji} คืนนี้`, "แค่แวะมาพักข้างกองไฟ"),
  quiet: "คืนนี้แขกไม่ได้วางของไว้ให้ทีมไหนเลย แวะเวียนมาที่กองไฟเรื่อยๆ และพกของมาไม่ซ้ำกัน",
  noPlot: "ของจากแขกเป็นลุคไว้แต่งต้นไม้ของทีม กดจับจองที่ดินก่อน แล้วทีมคุณก็มาร่วมลุ้นได้เลย",
  goneTitle: "🌙 แขกกลับไปแล้ว",
  gone: "แขกแวะมาที่กองไฟช่วงพักรอบแรกหลัง 1 ทุ่ม ปุ่มนี้กดดูผลได้ก่อนเที่ยงคืนของวันนั้น",
  /** What the guest brought, by the looks' names. */
  looks: (names: string[]) => `ของที่แขกพกมา: ${names.join(" · ")}`,
  /** The gift card's heading (handlers/tree.ts offerGift). */
  heading: (g: Guest) => named(g, "ของจาก", ""),
  fine: ROUND_GUEST.fine,
};
