/**
 * SHIFT High skill tree in Discord (features/shifthigh.ts). Buttons only: no
 * one types a command. Thai reviewed by Gemini (Antigravity) on 2026-12-19,
 * checked against AGENTS.md copy rules. Students are mostly minors: no line names a school, contact
 * or evidence note in public; the public level-up post says the skill and
 * level only.
 */
export const SHIFT_HIGH = {
  // /el skillcard description (max 100 characters).
  cardDescription: "โพสต์การ์ดสกิล SHIFT High ในห้องนี้ พร้อมปุ่มดูสกิล ให้เลเวล และเปิดแผนที่",
  // the card a Host posts in the round's channel.
  cardText: [
    "## 🌱 สกิล SHIFT High",
    "กดดูสกิลกับสถานีของยานได้ตลอด (เห็นแค่เราคนเดียว)",
    "พี่เลี้ยงกด **ให้เลเวล** ตอนเห็นหลักฐานจริง แล้วบอทจะประกาศให้ในห้องนี้",
  ].join("\n"),
  // button labels (max 80 characters).
  mySkillsButton: "ดูสกิลของฉัน",
  grantButton: "ให้เลเวล (พี่เลี้ยง)",
  mapButton: "🌐 แผนที่",
  treeButton: "🌐 ผังสกิล",
  linkButton: "เชื่อมบัญชี PassionSeed",
  retryButton: "เชื่อมแล้ว กดอีกที",
  backButton: "ย้อนกลับ",
  cardPosted: "โพสต์การ์ดแล้ว\nปักหมุดไว้ได้เลย ทุกคนจะได้หาง่าย",
  cardFailed: "โพสต์ในห้องนี้ไม่ได้\nเปิดสิทธิ์ให้บอทเห็นกับพิมพ์ในห้องนี้ก่อน แล้วลองใหม่นะ",

  // private answers.
  notLinked: [
    "ยังไม่ได้เชื่อม Discord กับบัญชี PassionSeed นะ",
    "กด **เชื่อมบัญชี PassionSeed** ล็อกอินบัญชีเว็บก่อน แล้วกลับมากดอีกที",
  ].join("\n"),
  notMentor: "ปุ่มนี้ไว้ให้พี่เลี้ยง SHIFT High กดนะ ถ้าเป็นพี่เลี้ยงแต่กดไม่ได้ ทักทีมงานให้เปิดสิทธิ์ในเว็บได้เลย",
  studentNotLinked: (userId: string) =>
    `<@${userId}> ยังไม่ได้เชื่อม Discord กับบัญชี PassionSeed\nให้เจ้าตัวกด "ดูสกิลของฉัน" ในการ์ดแล้วเชื่อมบัญชีก่อนนะ`,
  botTarget: "บอทไม่มีสกิลนะ เลือกคนอื่นได้เลย",
  failed: "บันทึกไม่ได้ ลองใหม่อีกทีนะ",
  expired: 'ปุ่มนี้หมดอายุแล้ว กลับไปกด "ให้เลเวล" ในการ์ดใหม่อีกทีนะ',

  // the progress view.
  mineTitle: "## สกิลของฉัน",
  theirTitle: (userId: string) => `## สกิลของ <@${userId}>`,
  station: (n: number, question: string) => `🚀 ยานอยู่สถานี ${n}: ${question}`,
  noStation: "🚀 ยังไม่ได้เลือกสถานี เปิดแผนที่บนเว็บแล้วพายานไปได้เลย",
  branchLine: (name: string, parts: string[]) => `**${name}**: ${parts.length ? parts.join(" · ") : "ยังไม่มีเลเวล"}`,
  skillPart: (name: string, level: number, max: number) => `${name} Lv ${level}/${max}`,
  total: (levels: number, skills: number, all: number) => `รวม ${levels} เลเวล (${skills}/${all} สกิล)`,

  // the grant steps (private, one message that changes).
  pickStudent: "## ให้เลเวล\nเลือกคนที่จะให้เลเวล",
  studentPlaceholder: "เลือกสมาชิก",
  pickBranch: (userId: string) => `## ให้เลเวล <@${userId}>\nเลือกสายสกิล`,
  branchPlaceholder: "เลือกสายสกิล",
  pickSkill: (userId: string, branch: string) => `## ให้เลเวล <@${userId}>\nสาย **${branch}**: เลือกสกิล`,
  skillPlaceholder: "เลือกสกิล",
  skillNow: (level: number, max: number) => (level > 0 ? `ตอนนี้ Lv ${level}/${max}` : `ยังไม่มีเลเวล (เต็ม Lv ${max})`),
  pickLevel: (userId: string, skill: string, mentorAsks: string) =>
    `## ให้เลเวล <@${userId}>\nสกิล **${skill}**: เลือกเลเวล\n> ลองถามดู: ${mentorAsks}`,
  levelPlaceholder: "เลือกเลเวล",
  levelOption: (level: number, title: string, held: boolean) => `Lv ${level}: ${title}${held ? " (ได้แล้ว)" : ""}`,
  // the evidence form (title max 45, label max 45).
  modalTitle: (skill: string, level: number) => `${skill} Lv ${level}`,
  evidenceLabel: "เห็นหลักฐานอะไรบ้าง",
  evidenceNote: (needed: string) =>
    [
      `สิ่งที่ต้องเห็น: ${needed}`,
      "โน้ตสิ่งที่เห็นจริงไว้สั้นๆ เช่น ลิงก์ จำนวน หรือคำพูดจริง",
      "ห้ามใส่ชื่อจริง เบอร์โทร หรือช่องทางติดต่อนะ",
    ].join("\n"),
  evidencePlaceholder: "เช่น ออกไปคุยกับคนจริงมา 5 คน มีโน้ตแปะไว้ในบอร์ดทีม",

  // after the grant.
  granted: (userId: string, skill: string, level: number, title: string) =>
    `ให้ **${skill} Lv ${level}: ${title}** กับ <@${userId}> แล้ว\nบอทประกาศให้ในห้องนี้เรียบร้อย`,
  grantedNoPost: (userId: string, skill: string, level: number, title: string) =>
    `ให้ **${skill} Lv ${level}: ${title}** กับ <@${userId}> แล้ว\nแต่บอทส่งประกาศในห้องนี้ไม่ได้นะ`,
  already: (userId: string, skill: string, level: number) => `<@${userId}> ได้ ${skill} Lv ${level} ไปแล้วนะ`,
  // the public level-up post in the channel (no evidence, no names beyond the mention).
  levelUp: (studentId: string, mentorId: string, skill: string, level: number, max: number, title: string) =>
    `🎉 <@${studentId}> ได้ **${skill} Lv ${level}/${max}: ${title}** แล้ว! (พี่เลี้ยง <@${mentorId}>)`,
} as const;
