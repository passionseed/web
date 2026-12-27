/**
 * The #start-here welcome (/el welcome): how a student gets in, where the
 * element comes from, when it opens, and the group-spaces-only rule. It
 * replaces the welcome posted on 22 Nov, which still told students to type
 * a /join code.
 *
 * Every Thai line waits for a native review before the event ([TH-REVIEW]).
 * No em dashes. The dates are facts.ts's (WELCOME_FACTS below; the bot
 * cannot import facts.ts, so welcome.test.ts holds them equal).
 */

/**
 * Copied from components/hackathon/poster/elemental/facts.ts: teamElementLocksAt,
 * and the opening slot of its schedule. callAt is the campfire call each
 * night (scripts/elemental/seed.ts EVENT_DEFAULTS.callAt).
 */
export const WELCOME_FACTS = {
  teamElementLocksAt: "2026-12-10T18:00:00+07:00",
  opening: { date: "2026-12-04", time: "19:00" },
  callAt: "19:55",
} as const;

/** The first line: /el welcome finds the bot's own earlier welcome by it. */
export const WELCOME_HEADING = "# ยินดีต้อนรับสู่ Elemental Hackathon 2026";

/** The rooms the welcome points to, found by name in the server; null when missing. */
export interface WelcomeRooms {
  /** ถามทีมงาน, the text channel where staff answer questions. */
  ask: string | null;
  /** เวที, the stage channel of the opening. */
  stage: string | null;
  /** 🔥 campfire, the voice channel of the nightly call. */
  campfire: string | null;
}

/** Channel names as staff made them; a missing room is written as its plain name. */
export const WELCOME_ROOM_NAMES: Record<keyof WelcomeRooms, string> = {
  ask: "ถามทีมงาน",
  stage: "เวที",
  campfire: "🔥 campfire",
};

const TH_WEEKDAYS = ["อาทิตย์", "จันทร์", "อังคาร", "พุธ", "พฤหัสบดี", "ศุกร์", "เสาร์"] as const;
const TH_MONTHS = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."] as const;

/** "ศุกร์ 4 ธ.ค." for a Bangkok day key "YYYY-MM-DD". */
export function thaiWeekdayDate(day: string): string {
  const [y, m, d] = day.split("-").map(Number);
  const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return `${TH_WEEKDAYS[weekday]} ${d} ${TH_MONTHS[m - 1]}`;
}

/** "ศุกร์ 4 ธ.ค. 18:00" for a Bangkok "YYYY-MM-DDTHH:MM…+07:00" time. */
function thaiWeekdayTime(at: string): string {
  return `${thaiWeekdayDate(at.slice(0, 10))} ${at.slice(11, 16)}`;
}

function room(rooms: WelcomeRooms, key: keyof WelcomeRooms): string {
  const id = rooms[key];
  return id ? `<#${id}>` : WELCOME_ROOM_NAMES[key];
}

export const WELCOME = {
  // [TH-REVIEW] the #start-here welcome (Markdown). "Welcome to Elemental Hackathon 2026. The event's rooms show
  // once you connect Discord to your seat. 1. Connect Discord: open your seat page on passionseed.org (the link is
  // in your sign-up confirmation email) and press "เข้า Discord ด้วยบัญชีของเรา"; no code to type. 2. Your element
  // comes from your team: teams pick it on their team page, changeable until {lock}; no team yet? ask in {ask}.
  // 3. Opening {opening} on {stage}; after that, every night at {campfire} {call}. Group rooms only: staff, mentors
  // and judges talk to you in group rooms only and never DM you; if anyone DMs you, or something feels wrong, type
  // /report in any room; only the safety staff see it."
  post: (rooms: WelcomeRooms, facts: typeof WELCOME_FACTS = WELCOME_FACTS): string =>
    [
      `${WELCOME_HEADING} 🌱`,
      "ห้องของกิจกรรมจะเปิดให้เห็นหลังเชื่อม Discord กับที่นั่งของคุณ",
      "",
      "**1. เชื่อม Discord**",
      'เปิดหน้าที่นั่งของคุณบน passionseed.org (ลิงก์อยู่ในอีเมลยืนยันการสมัคร) แล้วกดปุ่ม "เข้า Discord ด้วยบัญชีของเรา" ไม่ต้องพิมพ์รหัส',
      "",
      "**2. ธาตุมาจากทีมของคุณ**",
      `ทีมเลือกธาตุบนหน้าทีมใน passionseed.org เปลี่ยนได้ถึง${thaiWeekdayTime(facts.teamElementLocksAt)} ยังไม่มีทีม ถามได้ที่ ${room(rooms, "ask")}`,
      "",
      `**3. เปิดงาน${thaiWeekdayDate(facts.opening.date)} ${facts.opening.time} ที่ ${room(rooms, "stage")}**`,
      `หลังจากนั้นเจอกันทุกคืนที่ ${room(rooms, "campfire")} ${facts.callAt}`,
      "",
      "## คุยกันในห้องกลุ่มเท่านั้น",
      "ทีมงาน พี่เลี้ยง และกรรมการ คุยกับคุณในห้องกลุ่มเท่านั้น และจะไม่ทัก DM หาคุณ ถ้ามีใครทัก DM มา หรือมีเรื่องที่ไม่สบายใจ พิมพ์ `/report` ในห้องไหนก็ได้ มีแค่ทีมงานดูแลความปลอดภัยที่เห็น",
    ].join("\n"),

  // [TH-REVIEW] /el welcome description (staff tool, max 100 characters).
  description: "โพสต์หรือแก้ข้อความต้อนรับในห้อง start-here (เฉพาะ Host)",
  // [TH-REVIEW] staff: the bot's earlier welcome was edited in place.
  edited: (channelId: string) => `แก้ข้อความต้อนรับเดิมใน <#${channelId}> แล้ว`,
  // [TH-REVIEW] staff: no earlier welcome by the bot, so a new one was posted.
  posted: (channelId: string) => `โพสต์ข้อความต้อนรับใหม่ใน <#${channelId}> แล้ว`,
  // [TH-REVIEW] staff: appended when a room was not found by name, so the welcome names it without a link.
  missingRooms: (names: string[]) => `หาห้อง ${names.join(", ")} ไม่เจอ จึงเขียนเป็นชื่อห้องแทนลิงก์`,
  // [TH-REVIEW] staff: no start_here channel set in elemental_settings.
  noChannel: "ยังไม่ได้ตั้งห้อง start_here ใน elemental_settings",
} as const;
