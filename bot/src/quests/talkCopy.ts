/**
 * "คุยกับพี่" (20261201220000_shift_quest_talk, ./talk.ts): the staff card that
 * pings the mentors, the help channel post when one goes, the note when none
 * could in time, and /admin talk. Thai review 2026-12-01 (Antigravity Gemini
 * and Codex; Cursor is off on this server): where both flagged a line the fix
 * is applied (the reading closest to the first draft); every string stays
 * DRAFT until the founder's read, and lines only one reviewer flagged are as
 * drafted (the other reading is in the pull request). Group voice only: the
 * words never offer a 1:1 call or a DM, and the note when nobody came never
 * blames anyone.
 */

/** The two things a student can ask for (shift_quest_talk_requests.kind). */
export const TALK_KIND: Record<string, string> = {
  progress: "อัปเดตความคืบหน้า",
  stuck: "ติด อยากคุย",
};

/** The staff channel's card (outbox kind talk_request), with the reviewer role's ping and one button. */
export const TALK_CARD = {
  title: (kind: string) => `💬 คุยกับพี่: ${TALK_KIND[kind] ?? TALK_KIND.stuck}`,
  // Both reviewers: name the button, and fix the grammar (Gemini's wording).
  note: 'กดปุ่ม "ไปเลย" แล้วบอทจะชวนทั้งทีมเข้าห้องทำงานที่ว่าง (ถ้ายังไม่มี จะใช้ห้องกองไฟแทน) คุยกันเป็นกลุ่มในห้องเสียงเท่านั้น · ถ้าไม่มีใครกดภายใน 15 นาที เรื่องนี้จะยังอยู่ใน /review help',
  go: "🏃 ไปเลย",
  /** The button once someone went (disabled). Discord caps a label at 80 characters. */
  gone: (name: string) => `✅ ${name} ไปแล้ว`.slice(0, 80),
};

/** What the mentor who tapped sees (private). */
export const TALK_GO = {
  title: "🎧 ไปที่ห้องได้เลย",
  first: (roomId: string) => `ห้อง <#${roomId}> · บอทแท็กนักเรียนในห้องช่วยเหลือพร้อมลิงก์ห้องนี้แล้ว`,
  taken: (userId: string | null, roomId: string) =>
    // Both reviewers: the word order (Gemini's wording).
    `${userId ? `<@${userId}>` : "พี่อีกคน"} ไปที่ <#${roomId}> แล้ว เข้าไปช่วยกันได้`,
  takenTitle: "✅ มีพี่ไปแล้ว",
  join: "🎧 เข้าห้อง",
  noGuild: "ใช้ปุ่มนี้ในเซิร์ฟเวอร์ SHIFT เท่านั้น",
  /** The room is the campfire's voice channel because no work room exists yet (the mentor who went only). */
  campfire: "ยังไม่มีห้องทำงานด้วยกัน เลยใช้ห้องกองไฟแทน ใครผ่านมาก็เข้ามาฟังได้",
  noRoom: "ยังไม่มีห้องทำงานด้วยกันหรือห้องกองไฟที่นักเรียนเข้าได้ ให้แอดมินสร้างก่อนด้วย /admin workrooms (action: create)",
};

/** The help channel's post when a mentor goes (outbox kind talk_answered). */
export const TALK_ANSWERED = {
  // Tapping ไปเลย means a พี่ is on the way, not yet in the room (Codex), so no "มาแล้ว" or "รออยู่".
  title: "💬 พี่กำลังไป",
  waiting: (staffId: string | null, roomId: string | null) =>
    `${staffId ? `พี่ <@${staffId}>` : "พี่เลี้ยง"} กำลังไป${roomId ? `ที่ <#${roomId}>` : "ห้องทำงานด้วยกัน"}`,
  team: "เข้าห้องมาคุยพร้อมกันทั้งทีมได้เลย",
  // Both reviewers: a softer ending, and ห้องเสียงรวม (Gemini's wording, which keeps the safeguard line).
  bringTeam: "เข้าห้องได้เลย ชวนเพื่อนในทีมเข้ามาด้วยกันได้",
  note: "คุยกันเป็นกลุ่มในห้องเสียงรวมที่ทุกคนเห็นได้ ไม่มีห้องส่วนตัว",
  join: "🎧 เข้าห้อง",
};

/** The help channel's note when nobody could go within 15 minutes (outbox kind talk_missed). */
export const TALK_MISSED = {
  title: "💬 คุยกับพี่",
  // Both reviewers dropped มาไม่ทัน (it hints a mentor ran late); Gemini's wording, the same as the island's.
  body: "ตอนนี้ยังไม่มีพี่ว่าง เรื่องที่ส่งมาอยู่ในคิวของพี่เลี้ยงแล้ว ไม่ต้องส่งซ้ำ",
  note: "ระหว่างนี้เล่าในห้องนี้ให้เพื่อนช่วยดูก่อนก็ได้",
};

/** /admin talk (admins only). */
export const TALK_ADMIN = {
  description: "คุยกับพี่: เปิดปิด เวลาที่พี่อยู่ และสถิติ 7 วัน",
  stateOption: "เปิดหรือปิดปุ่มคุยกับพี่บนเกาะ",
  fromOption: "เริ่ม HH:MM เวลาไทย (ใส่คู่กับ to)",
  toOption: "ถึง HH:MM เวลาไทย (ใส่คู่กับ from)",
  feature: "คุยกับพี่ (ปุ่มบนเกาะ)",
  title: "💬 คุยกับพี่",
  on: (from: string, to: string, open: boolean) => `✅ เปิดอยู่ · พี่อยู่ช่วง ${from} ถึง ${to} เวลาไทย${open ? " (ตอนนี้เปิดรับ)" : ""}`,
  off: (from: string, to: string) => `⚪ ปิดอยู่ · ตั้งเวลาไว้ ${from} ถึง ${to} · เปิดด้วย /admin talk state:on`,
  week: (asked: number, answered: number, late: number, missed: number, waiting: number) =>
    `7 วันล่าสุด: ขอคุย **${asked}** · พี่ไป **${answered}**${late ? ` (หลัง 15 นาที ${late})` : ""} · ไม่มีใครกดทัน ${missed}${waiting ? ` · รออยู่ ${waiting}` : ""}`,
  // Both reviewers: the median line ran together and its empty line read as "to think about" (Gemini's wording).
  median: (minutes: number | null) =>
    minutes == null ? "ยังไม่มีข้อมูลพอคำนวณเวลาตอบรับ" : `ค่ากลางตั้งแต่ขอคุยถึงกดปุ่ม "ไปเลย": **${minutes}** นาที`,
  recentHead: "ล่าสุด",
  recentNone: "ยังไม่มีใครขอคุย",
  status: {
    waiting: "⏳ รอพี่",
    answered: "✅",
    missed: "💤 ไม่มีใครกดทัน",
  } as Record<string, string>,
  answeredBy: (userId: string | null, minutes: number | null) =>
    `${userId ? `<@${userId}>` : "พี่เลี้ยง"}${minutes == null ? "" : ` ใน ${minutes} นาที`}`,
  warnStaff: "⚠️ ยังไม่ได้ตั้งห้องทีมพี่เลี้ยง การ์ดแจ้งพี่จะรอจนกว่าจะตั้ง (/admin channel kind:staff)",
  warnHelp: "⚠️ ยังไม่ได้ตั้งห้อง help นักเรียนจะไม่ได้ยินว่าพี่มาแล้ว (/admin channel kind:help)",
  warnRole: "⚪ ยังไม่ได้ตั้งบทบาทพี่เลี้ยง การ์ดจะแท็กเฉพาะคนที่มีบทบาท reviewer ในแอป (/admin reviewer-role)",
  // Both reviewers: name the button (Gemini's wording).
  warnRooms: '⚠️ ยังไม่มีห้องทำงานด้วยกันหรือห้องกองไฟ กดปุ่ม "ไปเลย" จะยังไม่มีห้องให้เข้า (/admin workrooms action:create)',
  noteCampfire: '⚪ ยังไม่มีห้องทำงานด้วยกัน ปุ่ม "ไปเลย" จะพาไปห้องกองไฟแทน (/admin workrooms action:create)',
  fine: "นักเรียนเห็นปุ่มคุยกับพี่บนเกาะ นอกเวลาปุ่มบอกว่าพี่อยู่ช่วงไหน และให้ฝากเรื่องไว้ก่อน · ตั้งเวลาด้วย from และ to",
  needsMigration: "ฐานข้อมูลยังไม่มีคุยกับพี่ (ต้อง apply 20261201220000_shift_quest_talk ก่อน)",
  statusLine: (asked: number, answered: number, minutes: number | null) =>
    `คุยกับพี่ 7 วัน: ขอ ${asked} · พี่ไป ${answered}${minutes == null ? "" : ` · ค่ากลาง ${minutes} นาที`}`,
};
