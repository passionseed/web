/**
 * The 7 stops built around one real place, a PROPOSAL for Big to compare with the 7 stops on #806
 * (Big, 26 Dec 2026: students find a partner first, develop with it, then pilot). Not approved. It is
 * shown only on pull request previews; the live map still runs on the 12 stations in ./stations.ts.
 * Why each check is what it is: docs/features/shift-high-partner-path.md.
 *
 * Every Thai line in this file is a DRAFT until Big rewrites it. Students and partners read "ลอง 1 วัน"
 * or "ลองใช้ 5 วัน", never "pilot".
 */

import { AT_A_PLACE, CHECKER, WHO_TO_MEET } from "./safety";

export type Stop = {
  /** 1 to 7. */
  n: number;
  /** The question the stop asks, Thai, short. */
  question: string;
  /** What the map says once the team has passed it: how far it has come with its one real place. */
  done: string;
  /** What the map says before that, when it is worth looking forward to. */
  ahead?: string;
  /** Exactly two checks. Seven stops, 14 checks in all. */
  checks: [string, string];
  /** What the team does in the first 10 minutes, and what to bring to the next session. */
  seed: { now: string; next: string };
  /** What the mentor will ask. */
  asks: string;
  /** One hint, shown only when asked for. */
  stuck: string;
  /** Words to ask the outside person with. Always said together with STOPS_COPY.say.free. */
  say: string;
  /** Safety with people outside the team. Open where the team first goes out and first visits, folded elsewhere. */
  care?: readonly string[];
  /** Existing PassionSeed lessons that teach this stop's first step (lib/elemental/web/lessons.ts). */
  lessons?: { id: string; label: string; /** The lesson's own name, said small. */ name?: string }[];
  /** For a stop whose first step needs a skill or a choice: how, one step at a time. */
  how?: { label: string; steps: string[] };
  /** Said beside the checks when a result that looks like a failure still passes. */
  honest?: string;
  /** Stations of the 12-station map (./stations.ts) this stop takes over. Empty: the stop is new. */
  from: number[];
};

/** Before a team meets anyone, or visits a place. The rules themselves live in ./safety.ts. */
export const SAFETY: readonly string[] = [...WHO_TO_MEET, ...AT_A_PLACE];
/** The stops where the team first goes out and first visits: safety is open there. */
export const SAFETY_FIRST: readonly number[] = [1, 2];

export const STOPS: Stop[] = [
  {
    n: 1,
    question: "ใครเจอเรื่องนี้บ่อยสุด แล้วไปหาเขาได้ที่ไหน",
    done: "คุยแล้ว",
    checks: [
      "คุยแล้ว 3 คน แต่ละคนเล่าครั้งล่าสุดที่เจอเรื่องนี้",
      "เลือกมา 1 ที่ที่อยากไปดู แล้วส่งให้พี่ตรวจ",
    ],
    seed: { now: "แต่ละคนเขียนที่ที่เรื่องนี้เกิดขึ้น 3 ที่ แล้ววงที่ที่โรงเรียนหรือที่บ้านรู้จัก", next: "เอามาด้วย: เรื่องที่ได้ยินมา 3 เรื่อง" },
    asks: "ครั้งล่าสุดที่เรื่องนี้เกิด เขาทำอะไรต่อ",
    stuck: "เริ่มจากคนที่รู้จักอยู่แล้ว เช่น ครู หรือร้านที่ที่บ้านไปประจำ คนตอบตกลงบ่อยกว่าที่เราเดา",
    say: "พวกเราเป็นนักเรียน กำลังหาวิธีช่วยเรื่อง (เรื่องของทีม) ขอถาม 10 นาทีได้ไหม ไม่ได้มาขายอะไร",
    care: SAFETY,
    lessons: [{ id: "mom-test", label: "ถามยังไงไม่ให้คนตอบเอาใจเรา", name: "Mom Test" }],
    from: [1, 2],
  },
  {
    n: 2,
    question: "ตอนนี้เขาทำยังไง เสียอะไรไปเท่าไหร่",
    done: "ไปดูแล้ว",
    checks: [
      "พี่ตรวจที่นั้นแล้ว เราไปดูเขาทำจริง 1 ครั้ง และนับมาได้ 1 ตัวเลข เช่น กี่นาที หรือพลาดกี่ครั้ง",
      "เลือกแล้วว่าไปต่อ ทำให้เล็กลง หรือเปลี่ยนเรื่อง ตามเกณฑ์ที่เขียนไว้ก่อนไปดู",
    ],
    seed: { now: "เขียนให้จบประโยคนี้ก่อนไป: ถ้าเห็นว่า... เราจะเปลี่ยนเรื่อง", next: "เอามาด้วย: ตัวเลข 1 ตัว กับสิ่งที่เห็นแล้วแปลกใจ 1 อย่าง" },
    asks: "ถ้าไม่มีของเรา พรุ่งนี้เขาจะทำยังไง",
    stuck: "ถ้าไปดูไม่ได้ ขอให้เขาทำให้ดู 1 รอบ แล้วจับเวลา",
    say: "ขอมาดูตอนทำงานนี้จริง 1 ครั้ง ราว 20 นาที ไม่ถ่ายรูป ไม่กวนลูกค้า",
    care: SAFETY,
    from: [3, 4],
  },
  {
    n: 3,
    question: "แบบไหนใช้กับงานจริงของเขาได้",
    done: "ได้พาร์ตเนอร์แล้ว",
    ahead: "จะได้พาร์ตเนอร์ตรงนี้",
    checks: [
      "เขาแก้หรือตัดอะไรในภาพร่างของเราอย่างน้อย 1 จุด",
      "ตกลงแล้วว่าใครจะลอง ลองกับงานไหน และวันไหน",
    ],
    seed: { now: "ทุกคนวาดคนละแบบ 5 นาที ไม่ดูของกัน แล้วเลือก 2 แบบที่ต่างกันที่สุด", next: "เอามาด้วย: ภาพร่างที่มีรอยแก้ของเขา" },
    asks: "เขาแก้ตรงไหน แล้วเราเคยคิดไว้ว่ายังไง",
    stuck: "วาง 2 แบบคู่กัน แล้วถามว่าแบบไหนใช้ไม่ได้ เพราะอะไร",
    say: "มีภาพร่าง 2 แบบ ช่วยดูหน่อยว่าแบบไหนใช้กับงานจริงไม่ได้ เพราะอะไร ถ้าพอไหว ขอนัดวันลองกับงานจริง 1 อย่าง",
    care: SAFETY,
    from: [5],
  },
  {
    n: 4,
    question: "ทำงานหลักได้จนจบไหม",
    done: "ใช้ได้แล้ว",
    checks: [
      "คนนอกทีมเปิดจากเครื่องของเขา ทำงานหลักจนจบ โดยเราไม่ช่วยพูด",
      "ลองกับตัวอย่างจริงจากพาร์ตเนอร์ 3 ชิ้น แล้วผลตรงกับที่เขาทำเอง",
    ],
    seed: { now: "เขียนงานหลัก 1 อย่าง แล้วขีดทุกอย่างที่ไม่เกี่ยวออก", next: "เอามาด้วย: ลิงก์ที่พี่เปิดจากเครื่องพี่ได้เลย" },
    asks: "ถ้าผลที่ออกมาผิด เขาจะรู้ได้ยังไง",
    stuck: "ยังสร้างไม่เสร็จก็ลองได้ ใช้ชีตแล้วเราทำเองอยู่ข้างหลังไปก่อน",
    say: "ขอตัวอย่างงานจริง 3 ชิ้น ที่ลบชื่อและเบอร์คนออกแล้ว",
    care: SAFETY,
    // The tools are ones our lessons and SeedStack already use. DRAFT: Big rewrites
    how: {
      label: "จากของที่ยังพัง ไปเป็นลิงก์ที่คนอื่นเปิดได้",
      steps: [
        "เขียนงานหลักเป็น 1 ประโยค เช่น “พิมพ์วิชาที่สอบ แล้วเห็นว่าคืนนี้อ่านอะไรก่อน” อย่างอื่นยังไม่ต้องทำ",
        "สั่ง AI ทำแค่ประโยคนี้ มีคอมใช้ SeedStack มีแค่แท็บเล็ตใช้ AI Studio หรือ v0",
        "ถ้าพัง บอก AI ว่ากดอะไร อยากให้เกิดอะไร แล้วเกิดอะไรขึ้นแทน แก้ทีละอย่าง",
        "ถ้าที่อยู่ขึ้นว่า localhost คนอื่นจะยังเปิดไม่ได้ ใน SeedStack พิมพ์ /seedstack-live แล้วทำตามจนได้ลิงก์",
        "เปิดลิงก์จากมือถือของตัวเองก่อน ใช้ได้แล้วค่อยส่งให้คนลอง",
      ],
    },
    lessons: [
      { id: "install-seedstack", label: "ติดตั้ง SeedStack" }, // DRAFT: Big rewrites
      { id: "tablet-storyboard", label: "มีแค่แท็บเล็ต เริ่มยังไง" }, // DRAFT: Big rewrites
      { id: "make-it-yours", label: "บอก AI ให้แก้ยังไง และลิงก์ที่แชร์ได้" }, // DRAFT: Big rewrites
    ],
    from: [9],
  },
  {
    n: 5,
    question: "เขาใช้เองได้ไหม ตอนเราไม่อยู่",
    done: "ลองใช้แล้ว",
    checks: [
      "เขาใช้กับงานจริงแล้ว 1 ครั้ง เรานั่งดูเงียบๆ แล้วแก้ไป 1 อย่าง",
      "เขียนไว้ก่อนเริ่มลองว่า เห็นอะไรถึงจะไปต่อ แก้ก่อน หรือหยุด",
    ],
    seed: { now: "เดาว่าเขาจะหยุดตรงไหน 3 จุด เขียนวันที่ แล้วพับเก็บไว้", next: "เอามาด้วย: จุดที่เขาหยุดจริง เทียบกับที่เดาไว้" },
    asks: "ถ้าเขาไม่ได้ใช้เลยสักวัน เราจะรู้ได้ยังไง",
    stuck: "ถ้า 5 วันไม่ทัน ขอลอง 1 วันแทน แล้วบอกตามจริงว่าลอง 1 วัน",
    say: "ขอลองใช้ 5 วันทำงาน ทำวิธีเดิมคู่ไปด้วย เลิกวันไหนก็ได้ ไม่มีค่าใช้จ่าย",
    care: SAFETY,
    how: {
      label: "เลือกแบบที่ทันก่อนสอบ",
      steps: [
        "ลองใช้ 5 วัน: มีวันนัดแล้ว และลิงก์ใช้ได้ภายในเสาร์ 23 ม.ค.",
        "ลอง 1 วัน: มีพาร์ตเนอร์แล้ว แต่ของยังไม่เสร็จ ขอลองกับงานจริง 1 อย่าง ใน 1 วัน",
        "ยังไม่มีพาร์ตเนอร์: ให้คนที่เจอเรื่องนี้ 3 คนใช้ โดยเรานั่งดู แล้วหาพาร์ตเนอร์ต่อหลัง 6 ก.พ.",
        "28 ม.ค. ถึง 1 ก.พ. ไม่มีใครต้องแก้อะไร ถ้าพัง ให้เขากลับไปใช้วิธีเดิม บอกเขาตั้งแต่วันแรก",
      ],
    },
    from: [8, 9],
  },
  {
    n: 6,
    question: "ลองแล้ว อะไรเปลี่ยนไป",
    done: "เขาตัดสินใจแล้ว",
    checks: [
      "นับตัวเลขเดิมอีกครั้งด้วยวิธีเดิม แล้ววางก่อนกับหลังคู่กัน",
      "เขาบอกเองว่าจะใช้ต่อ ให้แก้ก่อน หรือพอแค่นี้ และเพราะอะไร",
    ],
    seed: { now: "ก่อนเปิดดูตัวเลข ทุกคนเขียนว่าเดาว่าเท่าไหร่", next: "เอามาด้วย: ตัวเลขก่อนกับหลัง และสิ่งที่พัง 1 อย่าง" },
    asks: "มีวันไหนที่เขากลับไปใช้วิธีเดิมไหม วันนั้นเกิดอะไรขึ้น",
    stuck: "เขาไม่ได้ใช้ก็เป็นคำตอบ ถามว่าครั้งล่าสุดที่เจอเรื่องนี้ เขาใช้อะไรแทน",
    say: "ขอคุยสรุป 15 นาที จะใช้ต่อ ให้แก้ก่อน หรือพอแค่นี้ ตอบตรงๆ ได้เลย",
    care: SAFETY,
    honest: "พอแค่นี้ก็ผ่าน ถ้าเล่าตามจริง",
    from: [],
  },
  {
    n: 7,
    question: "เล่าให้ฟังใน 3 นาที",
    done: "เล่าแล้ว",
    checks: [
      "เปิดของจริงให้ดู แล้วเล่าว่าเคยเดาอะไรผิด และเห็นอะไรถึงเปลี่ยนใจ",
      "จบด้วยคำขอ 1 อย่าง ที่จะพาไปหาที่ต่อไปที่เจอเรื่องเดียวกัน",
    ],
    seed: { now: "เล่าให้คนที่ยังไม่เคยฟังโปรเจกต์นี้ 1 รอบ แล้วถามว่าจำอะไรได้", next: "เอามาด้วย: เรื่อง 3 นาทีรอบแรก ยังไม่ต้องสวย" },
    asks: "ถ้าคนฟังตอบว่าได้ พรุ่งนี้เขาต้องทำอะไร",
    stuck: "เปิดที่เดาไว้ทุกครั้ง เลือกอันที่ผิดไกลที่สุด แล้วเริ่มเล่าจากตรงนั้น",
    say: "ขอเล่าเรื่องนี้วันที่ 6 ก.พ. ได้ไหม จะบอกชื่อที่นี่หรือไม่บอกก็ได้",
    from: [12],
  },
];

/** The live site's address on purpose: the lessons are switched off on previews. */
export const lessonHref = (id: string): string => `https://www.passionseed.org/hackathon/island/learn/${id}`;

/** The stop where a team can earn the green mark. */
export const GREEN_STOP = 6;

/** Old stations kept as optional extras for teams people come back to. Their content stays in ./stations.ts. */
export const BONUS_STATIONS: readonly number[] = [6, 7, 11];

/** Old station 10 (Team) is no stop any more: its job of giving work an owner is one step of the weekly loop (STOPS_COPY.habit). */
export const HABIT_STATION = 10;

/** Everything else the 7-stop map says. DRAFT: Big rewrites. */
export const STOPS_COPY = {
  title: "แผนที่ SHIFT High",
  lead: "หาที่จริง 1 ที่ที่เจอเรื่องนี้ แล้วทำของที่เขาได้ใช้จริงไปด้วยกัน",
  /** Each member's own note beside the team's answer. The whole team sees every one. */
  note: { ask: "ก่อนไปเดาว่าอะไร แล้วเห็นจริงเป็นยังไง", first: "เดาว่า", now: "เห็นจริง", same: "ตรงกับที่เดา", none: "เขียนที่เดาไว้ได้คนละใบบนบอร์ด" },
  /** The panel is the door to the team's board: the answer is made there, in any form. */
  board: {
    open: { empty: "เริ่มบนบอร์ดของทีม", working: "ทำต่อบนบอร์ดของทีม", sent: "ดูบนบอร์ดของทีม" },
    forms: "โน้ต ภาพวาด รูป หรือลิงก์ แบบไหนก็ได้",
    canvas: "วางแผ่นช่วยคิดบนบอร์ด",
    canvasOptional: "ไม่ใช้ก็ได้",
    canvasOff: "เอาแผ่นช่วยคิดออก",
    sent: "ส่งแล้ว",
    trail: "ที่ทีมส่งมาแล้ว",
    /** Names of the three sample states, for whoever reviews the preview. */
    works: { empty: "ยังว่าง", working: "กำลังทำ", sent: "ส่งแล้ว" },
  },
  green: {
    label: "เครื่องหมายสีเขียว",
    how: "ถ้าพาร์ตเนอร์ใช้เองตั้งแต่ 2 วันขึ้นไปโดยที่ทีมไม่ได้เตือน ทีมจะได้เครื่องหมายนี้",
    earned: "เขาใช้เองโดยไม่ต้องเตือน",
  },
  bonus: { label: "โบนัส", when: "สำหรับทีมที่มีคนกลับมาใช้เอง ไม่ทำก็ไปจนจบได้" },
  /** Above seed.now. */
  first: "10 นาทีแรก",
  /** Words for asking someone outside. */
  say: { label: "ขอเขายังไง", free: "ถ้าไม่สะดวก บอกได้เลยนะครับ/คะ ไม่ต้องมีเหตุผล" },
  next: { label: "ครั้งหน้าที่เจอพี่", asks: "พี่จะถามว่า" },
  /** Three habits in every class, whatever stop the team is at. */
  habit: {
    label: "ทำทุกครั้งที่เจอกัน",
    title: "เล่า เดา แล้วนัด",
    when: "ทำได้ตั้งแต่ครั้งแรก ไม่ว่าทีมอยู่สถานีไหน",
    steps: [
      "เล่าจากความจำก่อน คนละ 1 เรื่อง แล้วค่อยเปิดโน้ต",
      "ก่อนไปเจอใคร เขียนไว้ว่าเราเดาว่าอะไร",
      "ก่อนแยกกัน ตกลงว่าใครไป ไปวันไหน ไปที่ไหน",
    ],
    why: "จะบอกได้ว่าเคยเดาผิดตรงไหน ต้องมีที่เดาไว้ตั้งแต่ก่อนไป",
  },
  /** How close the team is to a real place that uses its product. */
  partner: {
    title: "ถึงไหนแล้วกับพาร์ตเนอร์",
    means: "พาร์ตเนอร์คือร้าน ห้องในโรงเรียน ชมรม หรือที่ไหนก็ได้ ที่เจอเรื่องนี้ซ้ำๆ และยอมลองของเรากับงานจริง",
    chat: `คุยกับเขาในกลุ่มที่มี${CHECKER} อยู่ด้วยเสมอ`,
    /** Visits stay locked until the place has been checked. */
    locked: {
      title: `รอ${CHECKER} ตรวจที่นี่ก่อน`,
      text: "ยังไม่นัดและยังไม่ไป ระหว่างนี้คุยกับคนที่โรงเรียนหรือคนที่ที่บ้านรู้จักต่อได้ และเขียนที่เดาไว้ได้เลย",
    },
    none: { title: "ตอนนี้ลองกับคนที่เจอเรื่องนี้ 3 คน", text: "ยังไม่มีพาร์ตเนอร์ก็ไปต่อได้เลย ให้ 3 คนนี้ใช้โดยเรานั่งดู เจอที่ที่พร้อมเมื่อไหร่ค่อยชวน" },
  },
} as const;

/** The one real place a team works with. Nobody visits it until `checked`. */
export type Place = { name: string; checked: boolean };

/** The steps towards a partner, each earned at a stop. `next` is what the team does to get there. */
export const PARTNER_STEPS: readonly { stop: number; label: string; next: string }[] = [
  { stop: 1, label: "คุย", next: "คุยกับ 3 คน แล้วเลือก 1 ที่ให้พี่ตรวจ" },
  { stop: 2, label: "ไปดู", next: "ไปดูเขาทำงานนี้จริง 1 ครั้ง" },
  { stop: 3, label: "พาร์ตเนอร์", next: "ให้เขาแก้ภาพร่าง แล้วนัดวันลอง" },
  { stop: 5, label: "ลองใช้", next: "ให้เขาใช้กับงานจริง" },
  { stop: 6, label: "ตัดสินใจ", next: "ให้เขาบอกเองว่าจะใช้ต่อไหม" },
];

/** How many steps a team at `stop` has made. Without a partner it goes on, but only the first two count. */
export function partnerSteps(stop: number, hasPartner: boolean): number {
  return PARTNER_STEPS.filter((step) => step.stop < stop && (hasPartner || step.stop < 3)).length;
}
