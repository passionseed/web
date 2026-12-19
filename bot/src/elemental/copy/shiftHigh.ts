/**
 * SHIFT High skill tree in Discord (features/shifthigh.ts). Buttons only: no
 * one types a command. Every Thai line waits for a native review
 * ([TH-REVIEW]). Students are mostly minors: no line names a school, contact
 * or evidence note in public; the public level-up post says the skill and
 * level only.
 */
export const SHIFT_HIGH = {
  // [TH-REVIEW] /el skillcard description (max 100 characters).
  cardDescription: "โพสต์การ์ดสกิล SHIFT High ในห้องนี้ (ปุ่มดูสกิล ให้เลเวล เปิดแผนที่)",
  // [TH-REVIEW] the card a Host posts in the round's channel.
  cardText: [
    "## 🌱 สกิล SHIFT High",
    "กดดูสกิลกับสถานีของยานเราได้ตลอด เห็นแค่เราคนเดียว",
    "พี่เลี้ยงกด **ให้เลเวล** เมื่อเห็นหลักฐานจริง แล้วบอทจะประกาศในห้องนี้",
  ].join("\n"),
  // [TH-REVIEW] button labels (max 80 characters).
  mySkillsButton: "ดูสกิลของฉัน",
  grantButton: "ให้เลเวล (พี่เลี้ยง)",
  mapButton: "🌐 แผนที่",
  treeButton: "🌐 ผังสกิล",
  linkButton: "เชื่อมบัญชี PassionSeed",
  retryButton: "เชื่อมแล้ว ดูอีกครั้ง",
  backButton: "ย้อนกลับ",
  cardPosted: "โพสต์การ์ดแล้ว กดปักหมุดไว้ให้น้องหาเจอได้เลย",
  cardFailed: "โพสต์ในห้องนี้ไม่ได้ ให้บอทเห็นและพิมพ์ในห้องนี้ก่อน แล้วลองใหม่",

  // [TH-REVIEW] private answers.
  notLinked: [
    "ยังไม่ได้เชื่อม Discord กับบัญชี PassionSeed",
    "กด **เชื่อมบัญชี PassionSeed** เข้าสู่ระบบด้วยบัญชีที่ใช้บนเว็บ แล้วกลับมากดปุ่มอีกครั้ง",
  ].join("\n"),
  notMentor: "ปุ่มนี้สำหรับพี่เลี้ยง SHIFT High เท่านั้น ถ้าเป็นพี่เลี้ยงแล้วกดไม่ได้ บอกทีมงานให้เพิ่มสิทธิ์ในบัญชีเว็บ",
  studentNotLinked: (userId: string) =>
    `<@${userId}> ยังไม่ได้เชื่อม Discord กับบัญชี PassionSeed ให้น้องกด "ดูสกิลของฉัน" ในการ์ดสกิล แล้วเชื่อมบัญชีก่อน`,
  botTarget: "บอทไม่มีสกิล เลือกน้องอีกคนได้เลย",
  failed: "บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง",
  expired: "ปุ่มนี้เก่าแล้ว กด ให้เลเวล ในการ์ดสกิลใหม่อีกครั้ง",

  // [TH-REVIEW] the progress view.
  mineTitle: "## สกิลของฉัน",
  theirTitle: (userId: string) => `## สกิลของ <@${userId}>`,
  station: (n: number, question: string) => `🚀 ยานอยู่สถานี ${n}: ${question}`,
  noStation: "🚀 ยังไม่ได้เลือกสถานี เปิดแผนที่บนเว็บแล้วพายานไปได้เลย",
  branchLine: (name: string, parts: string[]) => `**${name}**: ${parts.length ? parts.join(" · ") : "ยังไม่มีเลเวล"}`,
  skillPart: (name: string, level: number, max: number) => `${name} Lv ${level}/${max}`,
  total: (levels: number, skills: number, all: number) => `รวม ${levels} เลเวล ใน ${skills} จาก ${all} สกิล`,

  // [TH-REVIEW] the grant steps (private, one message that changes).
  pickStudent: "## ให้เลเวล\nเลือกน้องที่จะให้เลเวล",
  studentPlaceholder: "เลือกน้อง",
  pickBranch: (userId: string) => `## ให้เลเวล <@${userId}>\nเลือกสายสกิล`,
  branchPlaceholder: "เลือกสายสกิล",
  pickSkill: (userId: string, branch: string) => `## ให้เลเวล <@${userId}>\nสาย **${branch}**: เลือกสกิล`,
  skillPlaceholder: "เลือกสกิล",
  skillNow: (level: number, max: number) => (level > 0 ? `ตอนนี้ Lv ${level}/${max}` : `ยังไม่มีเลเวล (สูงสุด ${max})`),
  pickLevel: (userId: string, skill: string, mentorAsks: string) =>
    `## ให้เลเวล <@${userId}>\nสกิล **${skill}**: เลือกเลเวล\n> ถามน้อง: ${mentorAsks}`,
  levelPlaceholder: "เลือกเลเวล",
  levelOption: (level: number, title: string, held: boolean) => `Lv ${level}: ${title}${held ? " (มีแล้ว)" : ""}`,
  // [TH-REVIEW] the evidence form (title max 45, label max 45).
  modalTitle: (skill: string, level: number) => `${skill} Lv ${level}`,
  evidenceLabel: "เห็นหลักฐานอะไร",
  evidenceNote: (needed: string) =>
    `ต้องเห็น: ${needed}\nเขียนสิ่งที่เห็นจริง เช่น ลิงก์ จำนวน หรือคำพูด ห้ามใส่ชื่อจริง เบอร์ หรือช่องทางติดต่อ`,
  evidencePlaceholder: "เช่น คุยกับผู้ใช้จริง 5 คน มีโน้ตในบอร์ดทีม",

  // [TH-REVIEW] after the grant.
  granted: (userId: string, skill: string, level: number, title: string) =>
    `ให้ <@${userId}> **${skill} Lv ${level}: ${title}** แล้ว ประกาศในห้องนี้ให้แล้ว`,
  grantedNoPost: (userId: string, skill: string, level: number, title: string) =>
    `ให้ <@${userId}> **${skill} Lv ${level}: ${title}** แล้ว (ประกาศในห้องนี้ไม่ได้)`,
  already: (userId: string, skill: string, level: number) => `<@${userId}> มี ${skill} Lv ${level} อยู่แล้ว`,
  // [TH-REVIEW] the public level-up post in the channel (no evidence, no names beyond the mention).
  levelUp: (studentId: string, mentorId: string, skill: string, level: number, max: number, title: string) =>
    `🎉 <@${studentId}> ได้ **${skill} Lv ${level}/${max}: ${title}** (พี่เลี้ยง <@${mentorId}>)`,
} as const;
