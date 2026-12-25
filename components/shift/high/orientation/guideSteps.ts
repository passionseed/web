import { KIT_FIND_USERS } from "@/components/request-for-winners/toolkit/content";
import { stationByN } from "@/lib/content/shift-high";
import { MAX_MEMBERS } from "@/lib/shift-high/teams";

import { BUTTONS, TASK } from "./content";

/**
 * The guide's steps. Every Thai line is a DRAFT for Big; button names and questions are copied from
 * the live screens. It describes only what students can use today (22 Dec 2026).
 *
 * Swapping the 12 stations for something else: change START and the "station" step's picture.
 */

/** Full address on purpose: on a PR preview the buttons still open the real pages. */
const LIVE = "https://www.passionseed.org";

/** The round 1 text room. The round 1 role can see it; it can't see #shift-chat (checked 26 Dec 2026). */
export const ASK_ROOM = "#คุยกัน-รอบ1";

/** Stricter than the public kit's own line: round 1 students don't meet people their family doesn't know. */
const SAFETY =
  "ตอนนี้คุยเฉพาะคนในบ้าน คนที่โรงเรียน และคนที่ครอบครัวรู้จัก ไปหรือโทรพร้อมเพื่อนในทีมเสมอ ยกเว้นคุยกับคนในบ้านตัวเอง ก่อนไปบอกที่บ้านว่าไปไหน กี่โมง กับใคร และไม่ใส่ชื่อจริง เบอร์โทร หรือที่อยู่ของเขาในบันทึก";

/** Where every team starts. */
const first = stationByN(1)!;
const second = stationByN(2)!;
const START = { label: `สถานี ${first.n}`, question: first.question, cleared: first.cleared };

export type Shot = { file: string; alt: string; width: number; height: number };
export type Step = {
  id: string;
  /** Short name, for the list at the top. */
  short: string;
  title: string;
  lead?: string;
  /** What to do, in order. `**x**` marks a button's name. */
  todo: string[];
  shots: Shot[];
  caption?: string;
  /** Words explained, one row each: what is on the screen, or the levels of evidence. */
  terms?: { name: string; means: string }[];
  note?: string;
  button: { label: string; href: string };
  stuck: { when: string; fix: string }[];
};

const shot = (name: string, height: number, alt: string): Shot => ({ file: `/shift-high/orientation/guide/${name}.webp`, alt, width: 780, height });

const TEAM = `${LIVE}/shift-high/team`;
const KIT = `${LIVE}/shift-high/kit/find-users`;

export const STEPS: Step[] = [
  {
    id: "create",
    short: "สร้างทีม",
    title: "สร้างทีม",
    lead: "ให้คนเดียวในทีมทำข้อนี้ ถ้าเพื่อนส่งลิงก์ชวนมาแล้ว เปิดลิงก์นั้นได้เลย ไม่ต้องสร้างใหม่",
    todo: ["เปิดหน้าทีม แล้วล็อกอินด้วย Google หรือ Discord", "ใส่ชื่อทีม และเล่าสั้นๆ ว่าทำอะไร แก้ทีหลังได้", `กด **${BUTTONS.create}** ไวท์บอร์ดของทีมมาให้เลย`],
    shots: [shot("create", 800, "หน้าสร้างทีม มีช่องชื่อทีม ช่องเล่าว่าทีมทำอะไร และปุ่มสร้างทีม")],
    button: { label: "เปิดหน้าทีม", href: TEAM },
    stuck: [
      { when: "ยังไม่มีเพื่อนร่วมทีม", fix: `สร้างทีมไว้ก่อนได้ แล้วบอกใน ${ASK_ROOM} ว่ากำลังทำอะไรและขาดคนแบบไหน` },
      { when: "ขึ้นว่าอยู่ในทีมอื่นแล้ว", fix: "อยู่ได้ทีละทีม ถ้าจะย้าย เลื่อนลงล่างสุดของหน้าทีม เปิด ตั้งค่าทีม แล้วกด ออกจากทีม" },
    ],
  },
  {
    id: "invite",
    short: "ชวนเพื่อน",
    title: "ชวนเพื่อนเข้าทีม",
    lead: `ทีมหนึ่งมีได้ไม่เกิน ${MAX_MEMBERS} คน`,
    todo: [`ในหน้าทีม กด **${BUTTONS.invite}**`, "ส่งลิงก์ให้เพื่อนในทีมเท่านั้น", `เพื่อนเปิดลิงก์ ล็อกอิน แล้วกด **${BUTTONS.join}**`],
    shots: [shot("invite", 880, "หน้าทีม มียานของทีม ชื่อคนในทีม ปุ่มก๊อปลิงก์ชวนเพื่อน และปุ่มเปิดไวท์บอร์ดทีม")],
    button: { label: "เปิดหน้าทีม", href: TEAM },
    stuck: [
      { when: "เพื่อนเปิดแล้วขึ้นว่าลิงก์ใช้ไม่ได้", fix: "ก๊อปลิงก์จากหน้าทีมใหม่ แล้วส่งให้อีกครั้ง" },
      { when: "ลิงก์หลุดไปถึงคนอื่น", fix: "เปิด ตั้งค่าทีม แล้วกด เปลี่ยนลิงก์ชวน ลิงก์เก่าจะใช้ไม่ได้ คนที่อยู่ในทีมแล้วยังอยู่" },
    ],
  },
  {
    id: "station",
    short: "เปิดไวท์บอร์ด",
    title: "เปิดไวท์บอร์ด ดูคำถามแรก",
    lead: `ทุกทีมเริ่มที่${START.label}: ${START.question}`,
    todo: [`ในหน้าทีม กด **${BUTTONS.board}**`, "กด **ดูเพิ่ม** ที่แถบบนสุด จะเห็นว่าคำตอบต้องมีอะไรบ้าง", "แปะโน้ตเขียนคำตอบ เพื่อนในทีมเขียนบอร์ดเดียวกันได้"],
    shots: [shot("station", 1110, `${START.label} ${START.question} ผ่านเมื่อ: ${START.cleared.join(" / ")}`)],
    terms: [
      { name: first.name, means: `ปัญหาที่ทีมอยากแก้ เป็นชื่อของ${START.label}` },
      { name: first.question, means: "ตอบว่าใครเจอเรื่องอะไร ตอนไหน แล้วลำบากยังไง ยังไม่ต้องเล่าวิธีแก้" },
      { name: "ไล่หาต้นตอ", means: "ถามต่อว่าเพราะอะไร ไปทีละชั้น จากเรื่องที่เกิดขึ้นจริง" },
      { name: second.name, means: `กลุ่มคนที่เจอปัญหานี้หนักสุด เป็นสถานี ${second.n} ยังไม่ต้องทำตอนนี้` },
    ],
    note: "ยังไม่ครบก็เขียนไว้ก่อน แล้วค่อยกลับมาเพิ่ม",
    button: { label: "เปิดหน้าทีม", href: TEAM },
    stuck: [
      { when: "หน้าทีมไม่มีปุ่มเปิดไวท์บอร์ด", fix: "กด สร้างไวท์บอร์ดของทีม ในหน้าเดียวกัน" },
      { when: `ไม่เห็นแถบ${START.label}`, fix: "น่าจะเปิดบอร์ดอื่นอยู่ กลับไปเปิดจากหน้าทีม" },
    ],
  },
  {
    id: "solid",
    short: "เช็กไอเดีย",
    title: "ไอเดียเราแน่นหรือยัง",
    lead: "ถามทีม 2 ข้อ: ใครเจอเรื่องนี้หนักสุด แล้วรู้ได้ยังไง",
    todo: ["เขียนให้ชัดว่าเขาเป็นใคร อยู่ที่ไหน เจอได้เมื่อไหร่", "ดูทีละเรื่องที่ทีมเชื่อ แล้วแปะว่าอยู่ระดับไหนข้างล่างนี้", "เลือกข้อที่ยังเดาอยู่และสำคัญสุด 1 ข้อ ไปหาคำตอบก่อน"],
    shots: [shot("who", 610, "ตัวอย่าง เขียนแค่ นักเรียน กว้างไป เขียนว่า นักเรียน ม.6 ที่อ่านหนังสือสอบคนเดียวตอนดึก ชัดกว่า")],
    terms: [
      { name: "เดา", means: "ทีมคิดเอง ยังไม่ได้ถามใคร" },
      { name: "ได้ยินมา", means: "คนที่เจอเรื่องนี้เล่าให้ฟังเอง" },
      { name: "เห็นกับตา", means: "เห็นเขาทำจริง หรือเขาเปิดให้ดู" },
    ],
    note: "ยังเดาอยู่ไม่ใช่เรื่องผิด แค่ต้องรู้ว่าข้อไหนเดา",
    button: { label: "เปิดชุดหาคนใช้จริง", href: KIT },
    stuck: [{ when: "เลือกไม่ถูกว่าใครเจอหนักสุด", fix: "ถามว่าใครเจอบ่อยกว่า และใครเสียเวลา เงิน หรือแรงไปมากกว่า" }],
  },
  {
    id: "talk",
    short: "คุยกับคนจริง 1 คน",
    title: "ช่วงหยุดนี้ คุยกับคนจริง\u00a01\u00a0คน",
    lead: `คนละ 10 นาทีก็พอ ใครไหว ไปต่อให้ครบ ${TASK.people} คน`,
    todo: ["เลือกคนในบ้าน ที่โรงเรียน หรือคนที่ครอบครัวรู้จัก ที่เจอเรื่องนี้จริง", "ถามตาม 5 ข้อในภาพ ฟังให้มากกว่าพูด", `${TASK.note} แล้วแปะบนไวท์บอร์ด`],
    shots: [shot("ask", 1080, `5 คำถาม: ${KIT_FIND_USERS.steps.ask.questions.join(" / ")}`)],
    note: SAFETY,
    button: { label: "เปิดชุดคำถามและข้อความชวนคุย", href: KIT },
    stuck: [
      { when: "ไม่กล้าทัก", fix: "ในชุดคำถามมีข้อความชวนคุยให้ก๊อปไปเติมคำได้" },
      { when: "เขาชมว่าดีอย่างเดียว", fix: "หยุดเล่าไอเดีย แล้วถามว่าครั้งล่าสุดที่เจอเรื่องนี้เกิดอะไรขึ้น" },
    ],
  },
  {
    id: "send",
    short: "ส่งคำตอบ",
    title: "ส่งคำตอบให้พี่",
    todo: ["บนไวท์บอร์ด กด **ส่งคำตอบ**", "ใช้นิ้ววาดวงล้อมคำตอบทั้งหมด", "เช็กว่าเลือกครบ แล้วกด **ส่ง**"],
    shots: [shot("lasso", 760, "วาดวงเส้นประล้อมคำตอบบนไวท์บอร์ด"), shot("confirm", 760, "แถบบนสุดบอกว่าส่ง 2 ชิ้นเป็นคำตอบสถานี 1 พร้อมปุ่มส่ง")],
    note: "พี่ตรวจผ่าน ยานของทีมไปสถานีต่อไป ระหว่างรอ ทำข้อต่อไปล่วงหน้าได้",
    button: { label: "เปิดหน้าทีม", href: TEAM },
    stuck: [
      { when: "ขึ้นว่าในวงยังไม่มีอะไร", fix: "วาดวงใหม่ให้ใหญ่ขึ้น ล้อมคำตอบไว้ทั้งชิ้น" },
      { when: "ขึ้นว่าบอร์ดยังบันทึกไม่ได้", fix: "รอสักครู่ เช็กเน็ต แล้วกดส่งอีกครั้ง" },
    ],
  },
  {
    id: "update",
    short: "แก้คำตอบที่ส่งแล้ว",
    title: "แก้คำตอบที่ส่งไปแล้ว",
    lead: "แก้บนบอร์ดอย่างเดียวพี่ยังไม่เห็น ต้องกดอัปเดตด้วย",
    todo: [
      "แก้คำตอบบนไวท์บอร์ดให้เรียบร้อย",
      "ยังรอตรวจอยู่ กด **รอตรวจ** ที่แถบบน ถ้าพี่ส่งกลับมาแล้ว กด **โน้ตพี่** อ่านก่อน แล้วกด **อัปเดตคำตอบ**",
      "มีชิ้นใหม่ กด **+ วาดวงเพิ่ม** แล้วกด **อัปเดต**",
    ],
    shots: [shot("update", 760, "แถบบนสุดมีปุ่ม 2 รอตรวจ ไว้แก้คำตอบที่ส่งไปแล้ว")],
    caption: "ภาพนี้เป็นทีมที่ส่งสถานี 2 แล้ว จึงขึ้นว่า 2 รอตรวจ",
    button: { label: "เปิดหน้าทีม", href: TEAM },
    stuck: [{ when: "ขึ้นว่าชิ้นที่ส่งไปถูกลบหมดแล้ว", fix: "วาดวงล้อมคำตอบใหม่ แล้วกดอัปเดต" }],
  },
  {
    id: "hole",
    short: "ติดแล้วทำยังไง",
    title: "ติดเมื่อไหร่ จอดที่หลุมดำ",
    lead: "ติดเป็นเรื่องปกติ ไอเดียไม่เวิร์กก็เปลี่ยนได้",
    todo: ["ในหน้าทีม เลื่อนลงไปที่ หลุมดำ", "เล่าสั้นๆ ว่าติดตรงไหน แล้วกด **จอดยานที่หลุมดำ**", "ไปต่อได้แล้ว กด **ออกจากหลุมดำ**"],
    shots: [shot("hole", 520, "ส่วนหลุมดำในหน้าทีม มีช่องเล่าว่าติดตรงไหน และปุ่มจอดยานที่หลุมดำ")],
    note: "งานและคำตอบที่ทำไว้ยังอยู่ครบ",
    button: { label: "เปิดหน้าทีม", href: TEAM },
    stuck: [{ when: "ไม่รู้ว่าจะเล่ายังไง", fix: "ไม่ต้องเขียนก็จอดได้ แล้วค่อยเล่าในคลาส" }],
  },
];
