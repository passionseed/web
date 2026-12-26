/**
 * The 7 stops built around one real place, a PROPOSAL for Big to compare with the 7 stops on #806
 * (Big, 26 Dec 2026: students find a partner first, develop with it, then pilot). Not approved. It is
 * shown only on pull request previews; the live map still runs on the 12 stations in ./stations.ts.
 * Why each check is what it is: docs/features/shift-high-partner-path.md.
 *
 * Every Thai line in this file is a DRAFT until Big rewrites it. Students and partners read "ลอง 1 วัน"
 * or "ลองใช้ 5 วัน", never "pilot".
 */

import { ASK_AT, CHECKER } from "./safety";

/** One of two ways to do a stop. The team picks, may change its mind, and both ways end at the same checks. */
export type Way = {
  id: "direct" | "door";
  label: string;
  /** Who that could be. */
  like: string;
  steps: [string, string, string];
  /** Words to ask with, in place of the stop's own. */
  say: string;
  /** One line that must be read before going, always in view. */
  mind?: string;
};

export type Stop = {
  /** 1 to 7. */
  n: number;
  /** The question the stop asks, Thai, short. */
  question: string;
  /** The stop as one thing to do. The only words a student must read, so at most GO_MAX letters. */
  go: string;
  /** How, in three lines a student can take in at a glance, each at most STEP_MAX letters. The full checks stay behind a tap. */
  steps: [string, string, string];
  /** Set where a team may pick who to start with. The first way has the stop's own steps. */
  ways?: [Way, Way];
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
  /** Set where the team meets someone, so the safety rules show (./safety.ts). Holds only what this stop adds to them. */
  care?: readonly string[];
  /** Existing PassionSeed lessons that teach this stop's first step (lib/elemental/web/lessons.ts). */
  lessons?: { id: string; label: string; /** The lesson's own name, said small. */ name?: string }[];
  /** For a stop whose first step needs a skill the team may not have: how, one step at a time. */
  how?: { label: string; steps: string[]; /** Another way, for a team that wants it. Folded. */ more?: { label: string; steps: string[] } };
  /** Said beside the checks when a result that looks like a failure still passes. */
  honest?: string;
  /** Stations of the 12-station map (./stations.ts) this stop takes over. Empty: the stop is new. */
  from: number[];
};

/** What fits beside a planet and on a button-sized headline. A test holds every stop to it. */
export const GO_MAX = 28;
export const STEP_MAX = 36;

const FIRST_SAY = "พวกเราเป็นนักเรียน กำลังหาวิธีช่วยเรื่อง (เรื่องของทีม) ขอถาม 10 นาทีได้ไหม ไม่ได้มาขายอะไร";
const FIRST_STEPS: Way["steps"] = ["นึกถึง 3 คนที่น่าจะเจอ", "ถามว่าครั้งล่าสุดเป็นยังไง", "เลือก 1 ที่ที่อยากไปดู"];

/**
 * Who to start with (Big, 26 Dec 2026: "They can pick. And it leads to customer still"). Straight to the people
 * who have the problem, or first to someone who meets them every day and can introduce them. DRAFT
 */
const FIRST_WAYS: [Way, Way] = [
  { id: "direct", label: "คนที่เจอเรื่องนี้เอง", like: "เช่น เพื่อน คนที่บ้าน", steps: FIRST_STEPS, say: FIRST_SAY },
  {
    id: "door",
    label: "คนที่พาเราไปหาเขาได้",
    like: "เช่น ครู เจ้าของร้าน หัวหน้าชมรม",
    steps: ["วาดว่าใครเกี่ยวกับเรื่องนี้บ้าง", "คุยกับคนที่เจอพวกเขาบ่อยสุด", "ขอให้แนะนำ 3 คน แล้วไปคุย"],
    say: "พวกเราเป็นนักเรียน กำลังหาวิธีช่วยเรื่อง (เรื่องของทีม) ขอถาม 10 นาทีได้ไหม แล้วช่วยแนะนำคนที่เจอเรื่องนี้ให้เราคุยด้วยได้ไหม",
    mind: "คุยได้แค่คนที่ที่บ้านหรือโรงเรียนรู้จัก",
  },
];

/** Where a team watches someone's real work. */
export const VISIT_STOPS: readonly number[] = [2, 5];
/** All three count the same: teammates may live in different provinces. DRAFT: Big rewrites */
export const VISIT_WAYS: readonly string[] = [
  "ไปที่นั่น กับเพื่อนในทีมอย่างน้อย 1 คน",
  "เพื่อนอยู่คนละจังหวัด: ไป 1 คนกับผู้ปกครองหรือครู แล้วโทรให้เพื่อนฟังด้วย ถ้าเจ้าของที่โอเค",
  `ไปไม่ได้: ให้เขาทำให้ดูในวิดีโอคอลกลุ่ม ที่มี${CHECKER} อยู่ในสาย`,
];

/** The stops where the team first goes out and first visits. */
export const SAFETY_FIRST: readonly number[] = [1, 2];

export const STOPS: Stop[] = [
  {
    n: 1,
    question: "ใครเจอเรื่องนี้บ่อยสุด แล้วไปหาเขาได้ที่ไหน",
    go: "คุยกับ 3 คนที่เจอเรื่องนี้",
    steps: FIRST_STEPS,
    ways: FIRST_WAYS,
    done: "คุยแล้ว",
    checks: [
      "คุยแล้ว 3 คน แต่ละคนเล่าครั้งล่าสุดที่เจอเรื่องนี้",
      "เลือกมา 1 ที่ที่อยากไปดู แล้วส่งให้ทีมงานตรวจ",
    ],
    seed: { now: "มากัน 2 คนก็เริ่มได้: เขียนคนที่โรงเรียนหรือที่บ้านที่น่าจะเจอเรื่องนี้ 3 คน แล้วเลือกว่าจะคุยกับใครก่อน", next: "เอามาด้วย: เรื่องที่ได้ยินมา 3 เรื่อง" },
    asks: "ครั้งล่าสุดที่เรื่องนี้เกิด เขาทำอะไรต่อ",
    stuck: "เริ่มจากคนที่รู้จักอยู่แล้ว เช่น ครู หรือร้านที่ที่บ้านไปประจำ คนตอบตกลงบ่อยกว่าที่เราเดา",
    say: FIRST_SAY,
    care: [],
    lessons: [{ id: "mom-test", label: "ถามยังไงไม่ให้คนตอบเอาใจเรา", name: "Mom Test" }],
    from: [1, 2],
  },
  {
    n: 2,
    question: "ตอนนี้เขาทำยังไง เสียอะไรไปเท่าไหร่",
    go: "ไปดูเขาทำจริง 1 ครั้ง",
    steps: ["เขียนว่าเห็นอะไรถึงจะเปลี่ยนเรื่อง", "ดูเขาทำจริง 1 ครั้ง", "นับมา 1 ตัวเลข"],
    done: "ไปดูแล้ว",
    checks: [
      "ทีมงานตรวจที่นั้นแล้ว เราได้ดูเขาทำจริง 1 ครั้ง และนับมาได้ 1 ตัวเลข เช่น กี่นาที หรือพลาดกี่ครั้ง",
      "เลือกแล้วว่าไปต่อ ทำให้เล็กลง หรือเปลี่ยนเรื่อง ตามประโยคที่เขียนไว้ก่อนไป: ถ้าเห็นว่า… เราจะเปลี่ยนเรื่อง",
    ],
    seed: { now: "เขียนให้จบประโยคนี้ก่อนไป: ถ้าเห็นว่า… เราจะเปลี่ยนเรื่อง", next: "เอามาด้วย: ตัวเลข 1 ตัว กับสิ่งที่เห็นแล้วแปลกใจ 1 อย่าง" },
    asks: "ถ้าไม่มีของเรา พรุ่งนี้เขาจะทำยังไง",
    stuck: "ถ้าไปดูไม่ได้ ขอให้เขาทำให้ดู 1 รอบ แล้วจับเวลา",
    say: "ขอดูตอนทำงานนี้จริง 1 ครั้ง ราว 20 นาที ไปหาที่นั่น หรือวิดีโอคอลก็ได้ วันไหนสะดวก ไม่ถ่ายรูป ไม่กวนลูกค้า",
    care: [],
    from: [3, 4],
  },
  {
    n: 3,
    question: "แบบไหนใช้กับงานจริงของเขาได้",
    go: "ให้เขาแก้ภาพร่างของเรา",
    steps: ["วาดคนละแบบ 5 นาที", "ให้เขาขีดแก้ แล้วฝากไว้ใช้ 1 อย่าง", "ให้เขาเลือกวันลองเอง"],
    done: "ได้พาร์ตเนอร์แล้ว",
    ahead: "จะได้พาร์ตเนอร์ตรงนี้",
    checks: [
      "เขาแก้ภาพร่างของเราอย่างน้อย 1 จุด และเราให้ของที่เขาใช้ได้เลย 1 อย่าง เช่น แบบฟอร์มเปล่า หรือภาพหน้าจอในมือถือ",
      "เขาเป็นคนบอกเองว่าจะลองกับงานไหน วันไหน",
    ],
    seed: { now: "ทุกคนวาดคนละแบบ 5 นาที ไม่ดูของกัน แล้วเลือก 2 แบบที่ต่างกันที่สุด", next: "เอามาด้วย: ภาพร่างที่มีรอยแก้ของเขา" },
    asks: "เขาแก้ตรงไหน แล้วเราเคยคิดไว้ว่ายังไง",
    stuck: "วาง 2 แบบคู่กัน แล้วถามว่าแบบไหนใช้ไม่ได้ เพราะอะไร",
    say: "มีภาพร่าง 2 แบบ ช่วยดูหน่อยว่าแบบไหนใช้กับงานจริงไม่ได้ เพราะอะไร แบบฟอร์มนี้ให้ไว้ใช้ได้เลย ถ้าอยากลองกับงานจริง 1 อย่าง วันไหนสะดวก",
    care: [],
    from: [5],
  },
  {
    n: 4,
    question: "ทำงานหลักได้จนจบไหม",
    go: "ให้คนนอกทีมใช้จนจบ",
    steps: ["ทำแค่งานหลัก 1 อย่าง", "ลองกับตัวอย่างสมมติ 3 ชิ้น", "ให้คนนอกทีมทำเอง เราไม่ช่วย"],
    done: "ใช้ได้แล้ว",
    checks: [
      "คนนอกทีมเปิดจากเครื่องของเขา ทำงานหลักจนจบ โดยเราไม่ช่วยพูด",
      "ทำตัวอย่างสมมติ 3 ชิ้น ให้คนที่ทำงานนี้ดูแล้วบอกว่าเหมือนของจริง และผลที่ออกมาถูกทั้ง 3 ชิ้น",
    ],
    seed: { now: "เขียนงานหลัก 1 อย่าง แล้วขีดทุกอย่างที่ไม่เกี่ยวออก", next: "เอามาด้วย: ลิงก์ที่พี่เปิดจากเครื่องพี่ได้เลย" },
    asks: "ถ้าผลที่ออกมาผิด เขาจะรู้ได้ยังไง",
    stuck: "ยังสร้างไม่เสร็จก็ลองได้ ใช้ฟอร์มรับข้อมูล แล้วคนในทีมทำผลลัพธ์ให้ดูตรงนั้น",
    say: "พวกเราทำตัวอย่างสมมติมา 3 ชิ้น หน้าตาเหมือนของจริงไหม ถ้าเป็นโรงเรียน ขอแค่แบบฟอร์มเปล่า ไม่ต้องให้ข้อมูลของใคร",
    care: [],
    // One way in that needs no tool to learn. The rest are tools our lessons and SeedStack already use, without
    // Google AI Studio: its terms ask for 18 or older (checked 26 Dec 2026). DRAFT: Big rewrites
    how: {
      label: "ไม่เคยทำแอปเลย เริ่มจากฟอร์มก่อน",
      steps: [
        "เขียน 1 ประโยค: เขากรอกอะไร แล้วได้อะไรกลับไป เช่น “กรอกวิชาที่สอบ แล้วรู้ว่าคืนนี้อ่านอะไรก่อน”",
        "ทำ Google Form ถามแค่เท่าที่ต้องใช้ ไม่ถามชื่อหรือเบอร์",
        "เปิดลิงก์ฟอร์มจากมือถืออีกเครื่องก่อน เปิดได้แล้วค่อยส่งให้คนลอง",
        "พอเขากรอก คนในทีมทำผลลัพธ์ให้เขาดูตรงนั้นเลย ยังไม่ต้องมีแอป",
      ],
      more: {
        label: "อยากสร้างเป็นแอปด้วย AI",
        steps: [
          "เขียนงานหลักเป็น 1 ประโยค เช่น “พิมพ์วิชาที่สอบ แล้วเห็นว่าคืนนี้อ่านอะไรก่อน” อย่างอื่นยังไม่ต้องทำ",
          "สั่ง AI ทำแค่ประโยคนี้ มีคอมใช้ SeedStack มีแค่แท็บเล็ตใช้ v0",
          "ถ้าพัง บอก AI ว่ากดอะไร อยากให้เกิดอะไร แล้วเกิดอะไรขึ้นแทน แก้ทีละอย่าง",
          "ถ้าที่อยู่ขึ้นว่า localhost คนอื่นจะยังเปิดไม่ได้ ใน SeedStack พิมพ์ /seedstack-live แล้วทำตามจนได้ลิงก์",
          "เปิดลิงก์จากมือถือของตัวเองก่อน ใช้ได้แล้วค่อยส่งให้คนลอง",
        ],
      },
    },
    lessons: [
      { id: "install-seedstack", label: "ติดตั้ง SeedStack" }, // DRAFT: Big rewrites
      { id: "make-it-yours", label: "บอก AI ให้แก้ยังไง และลิงก์ที่แชร์ได้" }, // DRAFT: Big rewrites
    ],
    from: [9],
  },
  {
    n: 5,
    question: "เขาใช้เองได้ไหม ตอนเราไม่อยู่",
    go: "ให้เขาใช้กับงานจริง 1 วัน",
    steps: ["เขียนว่าเห็นอะไรถึงจะไปต่อ", "ให้เขาใช้ในวันที่เขาเลือก", "ดูเงียบๆ แล้วแก้ 1 อย่าง"],
    done: "ลองใช้แล้ว",
    checks: [
      "เขาใช้กับงานจริง 1 วัน ในวันที่เขาเลือกเอง เราดูเงียบๆ แล้วแก้ไป 1 อย่าง",
      "เขียนไว้ก่อนเริ่มลองว่า เห็นอะไรถึงจะไปต่อ แก้ก่อน หรือหยุด",
    ],
    seed: { now: "เดาว่าเขาจะหยุดตรงไหน 3 จุด เขียนวันที่ แล้วพับเก็บไว้", next: "เอามาด้วย: จุดที่เขาหยุดจริง เทียบกับที่เดาไว้" },
    asks: "ถ้าเขาไม่ได้ใช้เลยสักวัน เราจะรู้ได้ยังไง",
    stuck: "ถ้าวันที่นัดเขาไม่ว่าง ให้เขาเลือกวันใหม่ 1 ครั้ง ถ้าไม่ตอบ ลองกับคนที่เจอเรื่องนี้ 3 คนแทนได้เลย",
    say: "ขอลองกับงานจริง 1 วัน เลือกวันที่สะดวกได้เลย วันนั้นต้องทำวิธีเดิมคู่ไปด้วย เลยจะเสียเวลาเพิ่มนิดหน่อย เลิกกลางทางได้ ไม่มีค่าใช้จ่าย",
    care: [],
    how: {
      label: "เริ่มจาก 1 วัน",
      steps: [
        "ลอง 1 วัน: เขาเลือกวันเอง และทำวิธีเดิมคู่ไปด้วย",
        "ลองใช้ 5 วัน: ชวนต่อเมื่อวันแรกไปได้ดี และเขาอยากใช้ต่อเท่านั้น",
        "ยังไม่มีพาร์ตเนอร์: ให้คนที่เจอเรื่องนี้ 3 คนใช้ โดยเรานั่งดู แล้วหาพาร์ตเนอร์ต่อหลัง 6 ก.พ.",
        "28 ม.ค. ถึง 1 ก.พ. ไม่มีใครต้องแก้อะไร ถ้าพัง ให้เขากลับไปใช้วิธีเดิม บอกเขาตั้งแต่วันแรก",
      ],
    },
    from: [8, 9],
  },
  {
    n: 6,
    question: "ลองแล้ว อะไรเปลี่ยนไป",
    go: "ถามเขาว่าจะใช้ต่อไหม",
    steps: ["นับตัวเลขเดิมอีกครั้ง", "วางก่อนกับหลังคู่กัน", "ให้เขาตอบเอง พร้อมเหตุผล"],
    done: "เขาตัดสินใจแล้ว",
    checks: [
      "นับตัวเลขเดิมอีกครั้งด้วยวิธีเดิม แล้ววางก่อนกับหลังคู่กัน",
      "เขาบอกเองว่าจะใช้ต่อ ให้แก้ก่อน หรือพอแค่นี้ และเพราะอะไร",
    ],
    seed: { now: "ก่อนเปิดดูตัวเลข ทุกคนเขียนว่าเดาว่าเท่าไหร่", next: "เอามาด้วย: ตัวเลขก่อนกับหลัง และสิ่งที่พัง 1 อย่าง" },
    asks: "มีวันไหนที่เขากลับไปใช้วิธีเดิมไหม วันนั้นเกิดอะไรขึ้น",
    stuck: "เขาไม่ได้ใช้ก็เป็นคำตอบ ถามว่าครั้งล่าสุดที่เจอเรื่องนี้ เขาใช้อะไรแทน",
    say: "ขอคุยสรุป 15 นาที จะใช้ต่อ ให้แก้ก่อน หรือพอแค่นี้ ตอบตรงๆ ได้เลย",
    care: [],
    honest: "พอแค่นี้ก็ผ่าน ถ้าเล่าตามจริง",
    from: [],
  },
  {
    n: 7,
    question: "เล่าให้ฟังใน 3 นาที",
    go: "เล่าให้ฟังใน 3 นาที",
    steps: ["เปิดของจริงให้ดู", "เล่าว่าเคยเดาอะไรผิด", "จบด้วยคำขอ 1 อย่าง"],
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
  /** Who says so. The team's word stays the team's word until a mentor has marked it. */
  says: { team: "ทีมบอกว่า", mentor: "พี่ยืนยันแล้วว่า", waits: "รอพี่ยืนยัน" },
  title: "แผนที่ SHIFT High",
  /** Each member's own note beside the team's answer. The whole team sees every one. */
  note: { ask: "ก่อนไปเดาว่าอะไร แล้วเห็นจริงเป็นยังไง", first: "เดาว่า", now: "เห็นจริง", same: "ตรงกับที่เดา", none: "เขียนที่เดาไว้ได้คนละใบบนบอร์ด" },
  /** The panel is the door to the team's board: the answer is made there, in any form. */
  board: {
    open: { empty: "เริ่มบนบอร์ดของทีม", working: "ทำต่อบนบอร์ดของทีม", sent: "ดูบนบอร์ดของทีม" },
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
  bonus: { label: "โบนัส" },
  /** Above seed.now. */
  first: "10 นาทีแรก",
  /** Words for asking someone outside. */
  say: {
    free: "ถ้าไม่สะดวก บอกได้เลยนะครับ/คะ ไม่ต้องมีเหตุผล",
    silence: "เขาบอกวันเอง ถึงนับว่าตกลง ถ้าไม่ตอบ แปลว่าไม่ ไม่ต้องตามซ้ำ",
    school: "ถ้าเป็นห้องในโรงเรียน เริ่มจากครูที่รู้จักก่อน ขอให้ครูแนะนำเราให้",
  },
  next: { asks: "พี่จะถามว่า" },
  /** Three habits in every class, whatever stop the team is at. */
  habit: {
    label: "ทำทุกครั้งที่เจอกัน",
    title: "เล่า เดา แล้วนัด",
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
    chat: `คุยกับเขาในกลุ่มที่มี${CHECKER} อยู่ด้วยเสมอ ${ASK_AT}`,
    /** Visits stay locked until the place has been checked. */
    locked: {
      title: `รอ${CHECKER} ตรวจที่นี่ก่อน`,
      text: `ยังไม่นัดและยังไม่ไป ระหว่างนี้คุยกับคนที่โรงเรียนหรือคนที่ที่บ้านรู้จักต่อได้ และเขียนที่เดาไว้ได้เลย ${ASK_AT}`,
    },
    none: { title: "เริ่มจาก 1 คน แล้วค่อยครบ 3 คน", text: "ยังไม่มีพาร์ตเนอร์ก็ไปต่อได้เลย ให้คนที่เจอเรื่องนี้ลองใช้ โดยเรานั่งดู เจอที่ที่พร้อมเมื่อไหร่ค่อยชวน" },
  },
} as const;

/** The one real place a team works with. Nobody visits it until `checked`. */
export type Place = { name: string; checked: boolean; /** Who at home or at school knows it. Never a name. */ knownBy?: string };

/**
 * The steps towards a partner, each earned at a stop. A step counts only when the team says when it
 * happened (MAIN_DAYS), never because it sent work or moved on. `next` is what the team does to get there.
 */
export type PartnerStep = { stop: number; label: string; next: string };
export const PARTNER_STEPS: readonly PartnerStep[] = [
  { stop: 1, label: "คุย", next: "คุยกับ 3 คน แล้วเลือก 1 ที่ให้ทีมงานตรวจ" },
  { stop: 2, label: "ไปดู", next: "ดูเขาทำงานนี้จริง 1 ครั้ง" },
  { stop: 3, label: "พาร์ตเนอร์", next: "ให้เขาแก้ภาพร่าง แล้วให้เขาเลือกวันลอง" },
  { stop: 5, label: "ลองใช้", next: "ให้เขาใช้กับงานจริง 1 วัน" },
  { stop: 6, label: "ตัดสินใจ", next: "ให้เขาบอกเองว่าจะใช้ต่อไหม" },
];

/**
 * The main thing of each stop: what it asks before the ship leaves, and the same thing as a fact ("ทีมบอกว่า…",
 * or "พี่ยืนยันแล้วว่า…" once a mentor has marked it). A team without a partner answers about the people it talks
 * to. Stop 7 has none: a mentor passes it. DRAFT
 */
export const MAIN_DAYS: Partial<Record<number, { ask: string; fact: string }>> = {
  1: { ask: "คุยครบ 3 คนวันไหน", fact: "คุยครบ 3 คน" },
  2: { ask: "ได้ดูเขาทำจริงวันไหน", fact: "ได้ดูเขาทำจริง" },
  3: { ask: "เขาเลือกเองว่าจะลองวันไหน", fact: "เขาเลือกวันลองเอง" },
  4: { ask: "คนนอกทีมทำงานหลักจนจบวันไหน", fact: "คนนอกทีมทำงานหลักจนจบ" },
  5: { ask: "เขาใช้กับงานจริงวันไหน", fact: "เขาใช้กับงานจริง" },
  6: { ask: "เขาตอบว่ายังไง วันไหน", fact: "เขาตอบแล้วว่าจะใช้ต่อไหม" },
};
export const dayAskAt = (stop: number): string | null => MAIN_DAYS[stop]?.ask ?? null;
/** The stop whose main thing is that someone got to the end. */
export const FINISH_STOP = 4;
