/**
 * The 7-stop map, a PROPOSAL shown only at /shift-high/map/seven on pull request previews
 * (Big, 22 Dec 2026: "go 7, show me the preview first"). The live map still runs on the 12
 * stations in ./stations.ts: saved answers, teams and skills keep those numbers, so nothing here
 * may replace them. How the two line up: docs/features/shift-high-seven-stops.md.
 *
 * Every Thai line in this file is a DRAFT until Big rewrites it.
 */

export type Stop = {
  /** 1 to 7. */
  n: number;
  /** The question the stop asks, Thai, short. */
  question: string;
  /** Exactly two checks. Seven stops, 14 checks in all. */
  checks: [string, string];
  /** P'Seed's two lines: what the team can do now, and what a mentor does with them next session. */
  seed: { now: string; next: string };
  /** What to look after in other people while doing this stop: permission, names, money, going in pairs. */
  care?: string[];
  /** Said beside the checks when a result that looks like a failure still passes. */
  honest?: string;
  /** Stations of the 12-station map (./stations.ts) this stop takes over. Empty: the stop is new. */
  from: number[];
};

export const STOPS: Stop[] = [
  {
    n: 1,
    question: "ใครเจอปัญหานี้หนักสุด", // DRAFT: Big rewrites
    checks: [
      "คุยกับคนที่เจอเรื่องนี้จริงครบ 5 คน", // DRAFT: Big rewrites
      "เขียนได้ในประโยคเดียวว่าใครเจอปัญหาอะไรหนักสุด โดยไม่มีวิธีแก้ปนอยู่", // DRAFT: Big rewrites
    ],
    seed: {
      now: "ลิสต์คนที่ไปคุยได้จริง 5 คน แล้วเปิดบทเรียน Mom Test ก่อนเริ่มถาม", // DRAFT: Big rewrites
      next: "รอบคุยทีมครั้งหน้า เอาคำพูดที่ได้มาด้วย เดี๋ยวพี่ช่วยเกลาปัญหาให้เหลือประโยคเดียว", // DRAFT: Big rewrites
    },
    care: [
      "ก่อนจด ขอเขาก่อนว่าเอาคำพูดไปใช้ในงานทีมได้ไหม ถ้าเขาไม่โอเคก็ไม่ต้องจด", // DRAFT: Big rewrites
      "บนบอร์ดไม่ใส่ชื่อจริง รูป หรือช่องทางติดต่อของใคร", // DRAFT: Big rewrites
      "ถ้าไปคุยกับคนที่ไม่รู้จัก ไปกันอย่างน้อย 2 คน", // DRAFT: Big rewrites
    ],
    from: [1, 2],
  },
  {
    n: 2,
    question: "ตอนนี้เขาแก้ยังไง ไปต่อหรือเปลี่ยน", // DRAFT: Big rewrites
    checks: [
      "บอกได้ว่าตอนนี้เขาแก้ยังไงอยู่ และเสียเวลา เงิน หรือแรงไปเท่าไหร่", // DRAFT: Big rewrites
      "ทีมเลือกแล้วว่าจะไปต่อ ทำให้เล็กลง หรือเลิกทำเรื่องนี้ พร้อมเหตุผล", // DRAFT: Big rewrites
    ],
    seed: {
      now: "เปิดที่จดไว้จาก 5 คน แล้วเขียนว่าแต่ละคนแก้เรื่องนี้ยังไงอยู่ คนไหนยังไม่รู้ กลับไปถามเพิ่ม", // DRAFT: Big rewrites
      next: "รอบคุยทีมครั้งหน้า มาเลือกด้วยกันว่าจะไปต่อ ทำให้เล็กลง หรือเปลี่ยนเรื่อง", // DRAFT: Big rewrites
    },
    from: [3, 4],
  },
  {
    n: 3,
    question: "ของเราช่วยอะไรเขา", // DRAFT: Big rewrites
    checks: [
      "บอกได้ในประโยคเดียวว่าช่วยใคร ทำอะไร แล้วเขาได้อะไร", // DRAFT: Big rewrites
      "เอาภาพร่างให้คนที่เจอปัญหานี้ดู 1 คน แล้วจดว่าเขาว่ายังไง", // DRAFT: Big rewrites
    ],
    seed: {
      now: "วาดหน้าจอแรกลงกระดาษ แล้วเอาไปให้คนที่เคยคุยด้วยดู 1 คน", // DRAFT: Big rewrites
      next: "รอบคุยทีมครั้งหน้า เอาภาพร่างกับประโยคนี้มา เดี๋ยวพี่ช่วยตัดให้คม", // DRAFT: Big rewrites
    },
    from: [5],
  },
  {
    n: 4,
    question: "เปิดใช้ได้จริงไหม", // DRAFT: Big rewrites
    checks: [
      "มีลิงก์ที่คนอื่นเปิดเองได้ โดยทีมไม่ต้องช่วย", // DRAFT: Big rewrites
      "คนนอกทีมที่เพิ่งเคยเห็น ใช้งานหลักได้จนจบ", // DRAFT: Big rewrites
    ],
    seed: {
      now: "สั่ง AI สร้างแค่งานหลักอย่างเดียวก่อน แล้วส่งลิงก์ให้คนนอกทีมลองกด 1 คน", // DRAFT: Big rewrites
      next: "รอบคุยทีมครั้งหน้า พี่จะเปิดลิงก์จากมือถือให้ดูสดๆ แล้วช่วยดูว่าติดตรงไหน", // DRAFT: Big rewrites
    },
    from: [9],
  },
  {
    n: 5,
    question: "คนจริงใช้แล้วเป็นยังไง", // DRAFT: Big rewrites
    checks: [
      "นั่งดูคนจริงลองใช้ครบ 5 คน โดยไม่บอกใบ้", // DRAFT: Big rewrites
      "แก้ไปแล้วอย่างน้อย 1 อย่าง จากสิ่งที่เห็น", // DRAFT: Big rewrites
    ],
    seed: {
      now: "ชวนคนที่เจอปัญหานี้มาลองใช้ทีละคน นั่งดูเงียบๆ แล้วจดตรงที่เขาหยุดหรือกดผิด", // DRAFT: Big rewrites
      next: "รอบคุยทีมครั้งหน้า เอาที่จดไว้มา เดี๋ยวพี่ช่วยเลือกว่าแก้อะไรก่อน", // DRAFT: Big rewrites
    },
    care: [
      "ให้ลองใช้ฟรี ไม่เก็บเงินใคร", // DRAFT: Big rewrites
      "ถ้าจะถ่ายหรืออัดหน้าจอ ขอเขาก่อน และไม่ใส่ชื่อจริงของใครบนบอร์ด", // DRAFT: Big rewrites
    ],
    from: [8, 9],
  },
  {
    n: 6,
    question: "มีใครกลับมาใช้เองไหม", // DRAFT: Big rewrites
    checks: [
      "ครบ 1 สัปดาห์แล้ว กลับไปถามครบทั้ง 5 คน", // DRAFT: Big rewrites
      "บอกได้ว่าทำไมเขาถึงกลับมา หรือไม่กลับมา", // DRAFT: Big rewrites
    ],
    seed: {
      now: "นัดวันไว้เลยว่าจะกลับไปถามทั้ง 5 คนเมื่อไหร่ นับไป 1 สัปดาห์จากวันที่เขาลองใช้", // DRAFT: Big rewrites
      next: "รอบคุยทีมครั้งหน้า มาไล่ดูด้วยกันทีละคน ว่าใครกลับมาเอง ใครหายไป แล้วเพราะอะไร", // DRAFT: Big rewrites
    },
    honest: "ไม่มีใครกลับมาก็ผ่านได้ ถ้าเล่าตามจริงว่าเพราะอะไร", // DRAFT: Big rewrites
    from: [],
  },
  {
    n: 7,
    question: "เล่าให้ฟังใน 3 นาที", // DRAFT: Big rewrites
    checks: [
      "เปิดของจริงให้ดูสดๆ แล้วปิดด้วยคำขอ 1 อย่าง ว่าขออะไร จากใคร", // DRAFT: Big rewrites
      "เล่าเรื่องที่ทีมเคยคิดผิดด้วย 1 เรื่อง", // DRAFT: Big rewrites
    ],
    seed: {
      now: "เปิดโน้ต “ตอนแรกคิดว่าอะไร” จากทุกสถานี แล้วเลือกเรื่องที่เปลี่ยนทีมมากที่สุด", // DRAFT: Big rewrites
      next: "รอบคุยทีมครั้งหน้า มาซ้อมเล่าให้พี่ฟังใน 3 นาที เดี๋ยวพี่ช่วยตัดส่วนที่ไม่จำเป็นออก", // DRAFT: Big rewrites
    },
    from: [12],
  },
];

/** The stop where a team can earn the green mark. */
export const GREEN_STOP = 6;

/** Old stations kept as optional extras for teams people come back to. Their content stays in ./stations.ts. */
export const BONUS_STATIONS: readonly number[] = [6, 7, 11];

/** Old station 10 (Team) is no stop any more: its job of giving work an owner is one step of the weekly loop (STOPS_COPY.habit). */
export const HABIT_STATION = 10;

/** Everything else the 7-stop map says. DRAFT: Big rewrites. */
export const STOPS_COPY = {
  title: "แผนที่ SHIFT High",
  lead: "เริ่มสร้างได้ตั้งแต่วันแรก แต่ละสถานีไว้เช็กว่าทีมคิดถูกทางหรือยัง",
  /** Each member's own note beside the team's answer. The whole team sees every one. */
  note: { ask: "ตอนแรกคิดว่าอะไร แล้วอะไรทำให้เปลี่ยนใจ", same: "ยังคิดเหมือนเดิม", none: "เขียนได้คนละใบบนบอร์ด" },
  /** The panel is the door to the team's board: the answer is made there, in any form. */
  board: {
    open: { empty: "เริ่มบนบอร์ดของทีม", working: "ทำต่อบนบอร์ดของทีม", sent: "ดูบนบอร์ดของทีม" },
    forms: "โน้ต ภาพวาด รูป หรือลิงก์ แบบไหนก็ได้",
    canvas: "วางแคนวาสช่วยคิด",
    canvasOptional: "ไม่ใช้ก็ได้",
    canvasOff: "เอาแคนวาสออก",
    sent: "ส่งแล้ว",
    trail: "ที่ทีมส่งมาแล้ว",
    /** Names of the three sample states, for whoever reviews the preview. */
    works: { empty: "ยังว่าง", working: "กำลังทำ", sent: "ส่งแล้ว" },
  },
  green: {
    label: "เครื่องหมายสีเขียว",
    how: "ถ้ามีคนกลับมาใช้เองโดยที่ทีมไม่ได้ตาม ทีมจะได้เครื่องหมายนี้ แปลว่าเรื่องนี้อาจโตเป็น startup ได้",
    earned: "มีคนกลับมาใช้เองแล้ว",
  },
  bonus: { label: "โบนัส", when: "สำหรับทีมที่มีคนกลับมาใช้เอง ไม่ทำก็ไปจนจบได้" },
  /** The weekly feedback loop, whatever stop the team is at (Big, 22 Dec: "I want them to be on the feedback loop so fast"). */
  habit: {
    label: "ทำทุกสัปดาห์",
    title: "ให้คนจริงลอง แล้วแก้ 1 อย่าง",
    when: "เริ่มได้ตั้งแต่สัปดาห์แรก ไม่ต้องรอพี่ตรวจ",
    steps: [
      "เอาของที่มีตอนนี้ไปให้คนที่เจอปัญหานี้ดูหรือลอง 1 คน แค่ภาพร่างก็ได้",
      "จดว่าเขาทำอะไร และหยุดตรงไหน",
      "เลือกแก้ 1 อย่าง ตกลงว่าใครทำ แล้วสัปดาห์หน้าเอาไปให้ลองใหม่",
    ],
    why: "ยิ่งรู้เร็วว่าคิดผิดตรงไหน ยิ่งเสียเวลาสร้างของที่ไม่มีใครใช้น้อยลง",
  },
} as const;
