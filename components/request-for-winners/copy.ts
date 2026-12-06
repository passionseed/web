/**
 * Words on /rfw. Facts (dates, weeks, price) come from ./facts.ts, never from here.
 * Lines marked [TH-REVIEW] are new draft copy for the three-model Thai review
 * in AGENTS.md; the others shipped on the first page (PR #371).
 */

export const PAGE_COPY = {
  headline: ["เคยชนะการแข่งขันมาแล้ว", "เอาผลงานนั้นไปทำให้เป็นธุรกิจจริง"],
  pitch: (weeks: number) => `บ่มเพาะ ${weeks} สัปดาห์ ทำงานกับทีมบน PassionSeed whiteboard มีเช็กอินทุกสัปดาห์ และจบด้วย Demo Day`,
  apply: "สมัครเลย",
  // [TH-REVIEW]
  notWonYet: "ยังไม่เคยชนะ? ลงชื่อรอ SHIFT รอบหน้า",

  whoTitle: "ใครสมัครได้",
  who: [
    { label: "นักเรียนที่เคยชนะการแข่งขัน", body: "ชนะรายการไหนก็สมัครได้ ไม่จำเป็นต้องเป็นรายการของ PassionSeed" },
    { label: "ทีมจาก Elemental Hackathon", body: "ผลงานที่ดีที่สุดจาก Elemental ได้ต่อยอดในโครงการนี้" },
  ],

  weeksTitle: (weeks: number) => `${weeks} สัปดาห์`,
  weeksSub: "จากผลงานในการแข่งขัน สู่ธุรกิจจริง",
  week: (n: number) => `สัปดาห์ ${n}`,
  demoDay: "Demo Day",
  demoDayLine: "นำเสนอผลงานบนเวที Demo Day",
  whereLabel: "ทำงานที่ไหน",
  where: "PassionSeed whiteboard และเช็กอินทุกสัปดาห์",
  startsLabel: "เริ่ม",
  demoDayLabel: "Demo Day",
  priceLabel: "ค่าเข้าร่วม",
  formatLabel: "ออนไลน์หรือตัวจริง",
  closesLabel: "ปิดรับสมัคร",
  // [TH-REVIEW] "Not announced yet: price, Demo Day date … Apply now and we'll email you."
  pending: (items: string[]) => `ยังไม่ประกาศ: ${items.join(" ")} สมัครไว้ก่อนได้ เราจะแจ้งทางอีเมล`,
  weekPlanItem: "แผนรายสัปดาห์",

  getTitle: "สิ่งที่คุณได้",
  get: (weeks: number) => [`เวลา ${weeks} สัปดาห์เพื่อทำผลงานให้เป็นธุรกิจจริง`, "เช็กอินกับทีมทุกสัปดาห์", "เวที Demo Day เพื่อนำเสนอผลงาน"],
  askTitle: "สิ่งที่เราขอ",
  ask: ["เล่าประสบการณ์ของคุณให้คนอื่นฟัง", "ช่วยบอกต่อ PassionSeed"],

  moneyTitle: "เงินจาก Elemental ไปไหน",
  money: (name: string) =>
    `เราไม่เก็บกำไรจาก Elemental Hackathon ค่าสมัครที่เหลือหลังหักค่าจัดงาน นำมาจัด ${name} ทั้งหมด และเงินจากผู้สนับสนุนใช้เป็นเงินรางวัลและจัดโครงการนี้ เพื่อให้ผลงานของผู้ชนะได้ไปต่อจนเป็นธุรกิจจริง`,
  sponsorLink: "อยากร่วมสนับสนุน? ดูข้อเสนอสำหรับผู้สนับสนุน",

  parentsTitle: "สำหรับผู้ปกครอง",
  parents: "ทุกการพูดคุยอยู่ในพื้นที่ของทีมที่ทุกคนในทีมเห็น ไม่มีแชตส่วนตัวระหว่างผู้ใหญ่กับนักเรียน",

  closing: "ชนะมาแล้ว อย่าให้ผลงานจบแค่บนเวที",
  applyTitle: (name: string) => `สมัคร ${name}`,
  // [TH-REVIEW]
  applyLead: "ใช้เวลาราว 5 นาที เล่าผลงานที่ชนะ และสิ่งที่อยากพาไปต่อ",
  // [TH-REVIEW]
  closed: "ปิดรับสมัครแล้ว ขอบคุณทุกคนที่สนใจ",
} as const;

/** [TH-REVIEW] every line in FORM_COPY is draft copy. */
export const FORM_COPY = {
  winTitle: "ผลงานที่ชนะ",
  contestName: "ชื่อรายการแข่งขัน",
  contestNameHint: "ชื่อเต็มของรายการ และผู้จัด ถ้าจำได้",
  award: "ได้รางวัลอะไร",
  awardHint: "เช่น ชนะเลิศ รองชนะเลิศอันดับ 1 รางวัลขวัญใจกรรมการ",
  winYear: "ปีที่ได้รางวัล (พ.ศ.)",
  teamSize: "ตอนแข่ง ทีมมีกี่คน",
  proofUrl: "ลิงก์หลักฐาน (ถ้ามี)",
  proofUrlHint: "ประกาศผล เกียรติบัตร หรือโพสต์ของผู้จัด ยังไม่มีก็เว้นไว้ได้",
  project: "ผลงานที่ชนะคืออะไร",
  projectHint: "ทำอะไร แก้ปัญหาให้ใคร",
  business: "อยากพาผลงานนี้ไปเป็นธุรกิจแบบไหน",
  businessHint: "ใครจะใช้ ใครจะยอมจ่าย ยังไม่ชัดก็เล่าเท่าที่คิดไว้",

  youTitle: "เกี่ยวกับคุณ",
  fullName: "ชื่อ นามสกุล",
  nickname: "ชื่อเล่น (ถ้ามี)",
  stage: "ตอนนี้เรียนอยู่",
  school: "โรงเรียน หรือมหาวิทยาลัย",
  email: "อีเมล",
  emailHint: "เราใช้อีเมลนี้ติดต่อกลับเรื่องโครงการ",
  phone: "เบอร์โทร (ถ้ามี)",

  parentTitle: "ผู้ปกครอง",
  parentNote: "นักเรียนมัธยมต้องให้ผู้ปกครองรับรู้ก่อนสมัคร",
  parentName: "ชื่อผู้ปกครอง",
  parentPhone: "เบอร์ผู้ปกครอง",
  parentAware: "ผู้ปกครองรู้แล้วว่าฉันสมัครโครงการนี้",

  consent: "ยินยอมให้ PassionSeed เก็บข้อมูลนี้ และติดต่อกลับเรื่อง Request for Winners ทางอีเมลหรือโทรศัพท์",
  submit: "ส่งใบสมัคร",
  sending: "กำลังส่ง…",
  fix: "ยังกรอกไม่ครบ ดูช่องที่มีข้อความสีส้ม",
  failed: "ส่งไม่สำเร็จ ลองใหม่อีกครั้ง",
  notSetUp: "ระบบยังรับใบสมัครไม่ได้ ลองใหม่อีกครั้งในอีกสักครู่",
  closed: "ปิดรับสมัครแล้ว",

  doneTitle: "ได้รับใบสมัครแล้ว",
  done: (email: string) => `เราจะติดต่อกลับทาง ${email} เมื่อประกาศวันเริ่มและรายละเอียด`,
  doneBack: "กลับหน้าแรก PassionSeed",
} as const;
