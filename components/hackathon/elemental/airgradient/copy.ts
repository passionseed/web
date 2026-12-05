/**
 * Copy and facts for /hackathon/elemental/airgradient (Big, 2026-12-05).
 * Kit facts come only from AirGradient's email: 4 × Open Air (outdoor),
 * 1 × ONE (indoor); DIY, no soldering, open-source hardware and software with
 * full schematics; Open Air values on the dashboard or as JSON from the local
 * API; ONE has a built-in display. Every link below returned 200 on 2026-12-05.
 */

// [TH-REVIEW] DRAFT copy for the whole page.

export const PAGE_PATH = "/hackathon/elemental/airgradient";

export const SPONSORS = [
  { name: "Yintian", logo: "/hackathon/elemental/sponsor/yintian.png" },
  { name: "GEPP Sa-Ard", logo: "/hackathon/elemental/sponsor/gepp.png" },
  { name: "DHA Siamwalla", logo: "/hackathon/elemental/sponsor/dhas.png" },
  { name: "AirGradient", logo: "/hackathon/elemental/sponsor/airgradient-blue.svg" },
  { name: "De La Lita", logo: "/hackathon/elemental/sponsor/delalita.png" },
  { name: "Cocori", logo: "/hackathon/elemental/sponsor/cocori.png" },
  { name: "AI-Kid School", logo: "/hackathon/elemental/sponsor/ai-kid-school.png" },
  { name: "RDCW Slip Verify", logo: "/hackathon/elemental/sponsor/rdcw-slip-verify.png" },
] as const;

export const AIRGRADIENT_LOGO = "/hackathon/elemental/sponsor/airgradient-blue.svg";

/**
 * The two kits, each fact from airgradient.com/outdoor and /indoor (models
 * O-1PST and I-9PSL), gathered in the AirGradient thread on 2026-12-05. Photos
 * are AirGradient's own, credited as "ภาพ: airgradient.com".
 */
export const KITS = [
  {
    type: "outdoor",
    name: "AirGradient Open Air",
    where: "กลางแจ้ง",
    count: 4,
    points: [
      "วัดฝุ่น PM2.5 (และ PM1, PM10), CO₂, TVOC, NOx, อุณหภูมิ, ความชื้น",
      "กล่องพลาสติก ASA ทนแดด กันฝน ติดผนังหรือเสานอกบ้านได้",
      "ส่งค่าผ่าน Wi-Fi ขึ้นแดชบอร์ด หรือดึง JSON จาก local API เข้าโค้ดของทีม",
      "ใช้ไฟจากปลั๊ก USB 5V 2A ขึ้นไป (ไม่มีปลั๊กในกล่อง)",
      "ผลทดสอบ PM2.5 ภาคสนามของ AQ-SPEC (แคลิฟอร์เนีย) ติดกลุ่มดีที่สุด",
    ],
    photos: [
      { src: "/hackathon/elemental/airgradient/open-air-box.jpg", width: 1200, height: 885, alt: "เครื่อง AirGradient Open Air ที่ประกอบแล้ว วางคู่กล่อง" },
      { src: "/hackathon/elemental/airgradient/open-air-wall.jpg", width: 1200, height: 603, alt: "AirGradient Open Air ติดผนังนอกบ้าน" },
    ],
  },
  {
    type: "indoor",
    name: "AirGradient ONE",
    where: "ในอาคาร",
    count: 1,
    points: [
      "วัดค่าเดียวกับ Open Air ครบทั้ง 6 อย่าง",
      "จอ OLED 1.3 นิ้ว กับไฟ LED 11 ดวง อ่านค่าได้ที่ตัวเครื่อง",
      "CO₂ สูงแปลว่าห้องระบายอากาศไม่พอ ทำให้ปวดหัว ง่วง คิดช้า",
      "ได้ 2 รางวัลจาก AIRLAB Microsensors Challenge 2023 (ทดสอบที่ฝรั่งเศสและไทย)",
    ],
    photos: [
      { src: "/hackathon/elemental/airgradient/one-box.jpg", width: 1200, height: 904, alt: "เครื่อง AirGradient ONE ที่ประกอบแล้ว จอเปิดอยู่ วางคู่กล่อง" },
    ],
  },
] as const;

export const KIT_COMMON =
  "ทั้ง 2 รุ่น: ประกอบเองได้ ไม่ต้องบัดกรี ใช้ชิป ESP32-C3 โค้ด แบบวงจร และไฟล์ 3D เป็นโอเพนซอร์ส (CC-BY-SA 4.0) แก้หรือแฟลชเฟิร์มแวร์เองได้";

/** Our boxes say only "Open Air" and "ONE", so the specs above may differ from the exact units. */
export const KIT_SPEC_NOTE =
  "สเปกนี้มาจากรุ่นบนเว็บไซต์ AirGradient (Open Air O-1PST, ONE I-9PSL) กล่องที่เราได้เขียนแค่ Open Air และ ONE ไม่ได้ระบุรุ่น";

export const KIT_PHOTO_CREDIT = "ภาพเครื่อง: airgradient.com";

export const DOCS = [
  { label: "คู่มือและเอกสารทั้งหมดของ AirGradient", note: "วิธีประกอบ ตั้งค่า และใช้งาน", href: "https://www.airgradient.com/documentation/" },
  { label: "Open Air (กลางแจ้ง)", note: "หน้าเครื่องรุ่นวัดนอกอาคาร", href: "https://www.airgradient.com/outdoor/" },
  { label: "ONE (ในอาคาร)", note: "หน้าเครื่องรุ่นวัดในอาคาร", href: "https://www.airgradient.com/indoor/" },
  { label: "แดชบอร์ด AirGradient", note: "ดูค่าที่เครื่องวัดได้บนเว็บ", href: "https://app.airgradient.com/" },
  { label: "Local API ของเครื่อง", note: "ดึงค่าเป็น JSON ตรงจากเครื่องในวง Wi-Fi เดียวกัน", href: "https://github.com/Open-Air-Foundation/firmware-one-openair/blob/master/docs/local-server.md" },
  { label: "API ของแดชบอร์ด", note: "ดึงข้อมูลย้อนหลังจากแดชบอร์ดเข้าโค้ดของทีม", href: "https://api.airgradient.com/public/docs/api/v1/" },
  { label: "GitHub ของ AirGradient", note: "โค้ดและฮาร์ดแวร์โอเพนซอร์ส", href: "https://github.com/airgradienthq" },
] as const;

export const RULES = [
  "เปิดให้ทุกทีม ทุกธาตุ ทีมละ 1 คำขอ",
  "ทีมยืมเครื่องไปใช้ระหว่างสร้างงาน แล้วคืนให้ครบ ในกล่องเดิม",
  "หลังประกาศผล เครื่องจะเป็นรางวัลให้ทีมที่ชนะ",
  "รายละเอียดการส่งและการคืนเครื่อง ทีมงานจะแจ้งผู้ยืมโดยตรง",
] as const;

export const TIMELINE = [
  { when: "อาทิตย์ 6 ธ.ค. 09:00 น.", what: "ปิดรับคำขอ" },
  { when: "ประมาณ 11:00 น.", what: "แจ้งผลในห้องทีมบน Discord" },
  { when: "ช่วงเที่ยงวันอาทิตย์", what: "ส่งเครื่องออก" },
] as const;

export const QA = {
  title: "ถาม AirGradient ได้ตรงๆ",
  when: "จันทร์ 7 ธ.ค. 14:00 ถึง 15:00 น.",
  where: "ในห้อง Q&A ของงาน",
  link: "ดูห้อง Q&A และ Mentor",
  href: "/hackathon/elemental/mentors",
} as const;

export const FORM_COPY = {
  title: "ขอยืมเครื่อง",
  kitType: "เครื่องที่อยากยืม",
  outdoor: "Open Air (กลางแจ้ง)",
  indoor: "ONE (ในอาคาร)",
  why: "ทำไม: ปัญหาคืออะไร และใครคือคนจริงที่เจอปัญหานี้",
  whyHint: "เล่าถึงคนที่มีอยู่จริง เขาเจออะไร ที่ไหน",
  how: "วัดยังไง: จะวัดอะไร และวัดที่ไหน",
  howHint: "เช่น ค่าอะไร จุดไหน กี่วัน",
  data: "ข้อมูลจะไปอยู่ในต้นแบบของทีมยังไง",
  dataHint: "เช่น กราฟบนเว็บ แจ้งเตือน หรือป้ายหน้างาน",
  shipping: "ที่อยู่สำหรับส่งเครื่อง",
  shippingNote: "ใช้ส่งเครื่องเท่านั้น เห็นแค่ทีมงาน และจะลบหลังคืนเครื่อง ส่งแล้วจะไม่แสดงที่นี่อีก",
  recipientName: "ชื่อผู้รับ",
  address: "ที่อยู่",
  phone: "เบอร์โทรผู้รับ",
  board: "แนบลิงก์ไวท์บอร์ดของทีมให้อัตโนมัติ",
  noBoard: "ทีมยังไม่มีไวท์บอร์ด ส่งคำขอได้เลย",
  submit: "ส่งคำขอ",
  sending: "กำลังส่ง...",
} as const;

export const GATE_COPY = {
  signedOut: { title: "เข้าสู่ระบบเพื่อขอยืมเครื่อง", body: "ใช้บัญชีเดียวกับที่สมัครงาน หรือเข้าด้วย Discord", button: "เข้าสู่ระบบ" },
  notFound: { title: "ไม่พบการสมัครที่จ่ายแล้วในบัญชีนี้", body: "ลองเข้าด้วยบัญชีที่ใช้สมัคร หรือเข้าด้วย Discord" },
  noTeam: { title: "คำขอเป็นของทีม", body: "เข้าทีมหรือตั้งทีมก่อน แล้วค่อยกลับมาขอยืม" },
  noElement: { title: "ทีมยังไม่ได้เลือกธาตุ", body: "เลือกธาตุของทีมก่อน แล้วค่อยกลับมาส่งคำขอ", link: "เลือกธาตุของทีม", href: "/hackathon/elemental/home/element" },
  closed: { title: "ปิดรับคำขอแล้ว", body: "ปิดรับเมื่ออาทิตย์ 6 ธ.ค. 09:00 น. ยังเปิดดูเอกสารด้านบนได้" },
} as const;

export const STATUS_COPY = {
  title: "ทีมส่งคำขอแล้ว",
  pending: "รอผล แจ้งผลประมาณ 11:00 น. วันอาทิตย์ ในห้องทีมบน Discord",
  approved: "ได้ยืมเครื่องแล้ว ทีมงานจะแจ้งผู้รับเรื่องการส่งและการคืนโดยตรง",
  declined: "รอบนี้ยังไม่ได้ยืม เครื่องมีแค่ 5 เครื่อง ขอบคุณที่ส่งไอเดียมา",
  kit: { outdoor: "Open Air (กลางแจ้ง)", indoor: "ONE (ในอาคาร)" },
} as const;

/** Big's photo of the box as it arrived (2026-12-03): 1 ONE and 4 Open Air. */
export const KITS_PHOTO = {
  src: "/hackathon/elemental/airgradient/kits-box.jpg",
  alt: "กล่องจาก AirGradient: AirGradient ONE 1 กล่อง และ AirGradient Open Air 4 กล่อง",
  caption: "ของจริงที่มาถึงแล้ว: ONE 1 ชุด และ Open Air 4 ชุด",
};
