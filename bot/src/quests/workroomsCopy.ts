/**
 * The work rooms (handlers/workrooms.ts): a voice category for working
 * together, and the how-it-works post P'Seed pins about it. Time together in
 * any voice room counts on the island (20261130150000_shift_quest_voice_together):
 * these rooms only make it easy to find a room. Every string is DRAFT for the
 * three-model Thai review (2026-11-30). The post is P'Seed's voice: short,
 * warm statements, no question, no streak, no "you missed".
 */

/** The category and its rooms, created only when missing (matched by name). */
export const WORKROOMS = {
  category: "ทำงานด้วยกัน",
  rooms: ["ห้องทำงาน 1", "ห้องทำงาน 2"],
} as const;

/**
 * The pinned how-it-works post. 19:10 is the update round's default time
 * (shift_quest_update_round settings); change the line if staff move it.
 */
export const WORKROOMS_POST = {
  title: "🌱 ห้องทำงานด้วยกัน",
  lines: [
    "🔥 ทุกคืน 19:10 มีวงเล่าความคืบหน้าที่กองไฟ จองที่นั่งได้บนเกาะ",
    "🎧 นอกจากวง เข้าห้องเสียงไหนก็ได้กับเพื่อนอย่างน้อยหนึ่งคน เวลาที่อยู่ด้วยกันนับทั้งหมด",
    "⏱️ อยู่ด้วยกันครบ 15 นาที นับเป็นวันที่ลงมือแล้ว",
    "🏮 วันนั้นได้โคมที่ลานหนึ่งดวง และชิ้นส่วนสร้างบนแปลงของทีม",
    "🔒 ไม่ต้องเปิดกล้องหรือคุยตลอด P'Seed ไม่ฟังเสียง นับแค่ว่ามีเพื่อนอยู่ในห้องด้วย",
  ],
  fine: "ห้องเปิดให้ทุกคนเห็นและเข้าได้ ไม่มีห้องส่วนตัว",
  /** Also how the bot finds its own pinned post again: keep it unique to this post. */
  marker: "🌱 ประกาศห้องทำงานด้วยกันจาก P'Seed",
};

/** What /admin workrooms answers (staff only). */
export const WORKROOMS_ADMIN = {
  choicePreview: "preview (ดูก่อน ยังไม่เปลี่ยนอะไร)",
  choiceCreate: "create (สร้างห้องที่ยังไม่มี)",
  choicePost: "post (โพสต์และปักหมุดประกาศ)",
  previewTitle: "👀 ห้องทำงานด้วยกัน: ดูก่อน",
  createdTitle: "✅ ห้องทำงานด้วยกัน",
  postedTitle: "📌 โพสต์ประกาศแล้ว",
  previewFine: "ยังไม่ได้สร้างหรือโพสต์อะไร · create สร้างเฉพาะห้องที่ยังไม่มี · post โพสต์ประกาศด้านล่างในห้องที่เลือกแล้วปักหมุด",
  exists: (name: string) => `✅ มีแล้ว: **${name}**`,
  willCreate: (name: string) => `➕ จะสร้าง: **${name}**`,
  created: (name: string) => `➕ สร้างแล้ว: **${name}**`,
  roomsUnder: "ห้องเสียงในหมวดนี้",
  who: (roles: number) =>
    roles > 0
      ? `👥 ห้องใหม่เปิดให้บทบาทนักเรียน ${roles} บทบาท (และบทบาททีมงานถ้าเลือกไว้) ดู เข้า และพูดได้ ไม่ปิด @everyone จึงไม่มีห้องส่วนตัว`
      : "👥 ยังไม่ได้ตั้งบทบาทนักเรียน (/admin student-role) ห้องใหม่จะใช้สิทธิ์ตามค่าเริ่มต้นของเซิร์ฟเวอร์",
  closedWarn: (name: string) => `⚠️ นักเรียนยังมองไม่เห็นหรือเข้า **${name}** ไม่ได้ เปิดสิทธิ์ดูห้องและเข้าห้องให้บทบาทนักเรียนก่อน`,
  botPerms: "บอทยังสร้างห้องไม่ได้ ให้บอทมีสิทธิ์จัดการช่อง (Manage Channels) ดูช่อง เข้าห้องเสียง และพูด ทั้งเซิร์ฟเวอร์ก่อน",
  noGuild: "ใช้คำสั่งนี้ในเซิร์ฟเวอร์ SHIFT เท่านั้น",
  needChannel: "เลือกห้องข้อความที่จะโพสต์ประกาศด้วย (channel)",
  notText: "ประกาศต้องโพสต์ในห้องข้อความ",
  postBotPerms: "บอทยังโพสต์ในห้องนี้ไม่ได้ ให้บอทมีสิทธิ์ดูห้อง ส่งข้อความ แนบไฟล์ และอ่านประวัติข้อความก่อน",
  posted: (channelId: string, pinned: boolean) => `ประกาศอยู่ใน <#${channelId}> แล้ว${pinned ? " และปักหมุดไว้" : " (ปักหมุดไม่ได้ ให้บอทมีสิทธิ์ปักหมุดข้อความ)"}`,
  edited: (channelId: string) => `แก้ประกาศเดิมใน <#${channelId}> ให้เป็นฉบับล่าสุดแล้ว ไม่ได้โพสต์ซ้ำ`,
  failed: "ยังสร้างหรือโพสต์ไม่ครบ ดูสิทธิ์ของบอทแล้วลองใหม่ได้ คำสั่งนี้ทำซ้ำได้ ไม่สร้างซ้ำ",
} as const;
