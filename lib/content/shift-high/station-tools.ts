/**
 * เครื่องมือสถานีนี้: the tools a SHIFT High team gets for a station on its board (Big, 21 Dec:
 * "show frameworks and guide to watch vdo/read/ask ai more").
 *
 * DRAFT for Big and the mentors to edit. Every Thai line here is a first draft.
 *
 * - `framework`: the frame a team drops on its board. Its boxes are the station's own pass
 *   checklist (`cleared` in stations.ts, picked by index in `from`), so the frame and the mentor's
 *   check ask the same things. `slots` are the empty cells inside a box.
 * - `video` and `read`: links. Only links in VERIFIED_LINKS may go here (a test checks it);
 *   an empty list hides that row.
 * - `how`: the short read, shown in the panel itself.
 * - `teach`: what the AI coach teaches first (lib/shift-high/coachPrompt.ts builds the prompt).
 *
 * Stations 1 to 4 are filled. A station that is missing here still gets ถาม AI (with DEFAULT_TEACH),
 * but no frame, video or reading.
 */

export type ToolLink = { label: string; href: string };

export type FrameworkBox = {
  /** Index into the station's `cleared` list: that line is the box's prompt. */
  from: number;
  /** Empty cells inside the box, each with a short name. None: one big empty cell. */
  slots: string[];
};

export type StationTool = {
  framework: {
    /** The framework's name, on the frame and the button. */
    name: string;
    /** One line: what the frame helps the team see. */
    idea: string;
    boxes: FrameworkBox[];
  };
  video: ToolLink[];
  read: ToolLink[];
  /** How to fill the frame, at most four short lines. */
  how: string[];
  /** What the coach teaches first, as "ช่วยสอน <teach> ให้ฉันเข้าใจ". */
  teach: string;
};

/** PassionSeed's own lessons (short video clips with questions), each opened and checked live on 21 Dec 2026. */
const LESSON = {
  systemMap: { label: "วาดระบบก่อนเลือกทางแก้", href: "/hackathon/island/learn/system-map" },
  threeCircles: { label: "วาง Assumption แล้วหาคนจาก 3 วง", href: "/hackathon/island/learn/three-circles" },
  momTest: { label: "ทำไมคำตอบถึงหลอกเรา (Mom Test)", href: "/hackathon/island/learn/mom-test" },
  peopleToIdeas: { label: "3 วิธี จากเรื่องที่ได้ยิน สู่ไอเดีย", href: "/hackathon/island/learn/people-to-ideas" },
  sixSteps: { label: "6 ขั้น จากระบบ ถึงไอเดีย", href: "/hackathon/island/learn/six-steps" },
} satisfies Record<string, ToolLink>;

/** Every link allowed in this file. Add one only after opening it and checking it is the page it says. */
export const VERIFIED_LINKS: readonly string[] = Object.values(LESSON).map((l) => l.href);

export const DEFAULT_TEACH = "แนวคิดหลักของสถานีนี้";

export const STATION_TOOLS: Partial<Record<number, StationTool>> = {
  1: {
    framework: {
      name: "ประโยคปัญหา + ทำไม 5 ชั้น",
      idea: "เขียนปัญหาให้สั้น เอาคำพูดจริงมาวาง แล้วถามว่าทำไมซ้ำจนเจอต้นตอ",
      boxes: [
        { from: 0, slots: [] },
        { from: 1, slots: ["คนที่ 1", "คนที่ 2", "คนที่ 3", "คนที่ 4", "คนที่ 5"] },
        { from: 2, slots: ["ทำไม 1", "ทำไม 2", "ทำไม 3", "ทำไม 4", "ทำไม 5"] },
      ],
    },
    video: [LESSON.systemMap, LESSON.momTest],
    read: [],
    how: [
      "เขียนปัญหาเป็นประโยคเดียว ถ้ามีคำว่าแอปหรือเว็บอยู่ในประโยค แปลว่ามีวิธีแก้ปนแล้ว",
      "ใส่คำพูดของคนที่เจอเรื่องนี้เอง ช่องละ 1 คน บอกแค่ว่าเขาเป็นใคร เช่น ครูห้องสมุด ไม่ใส่ชื่อ",
      "ถามว่า \"ทำไมถึงเกิด\" แล้วถามต่อจากคำตอบนั้นอีกชั้น ไล่ลงไปจนกว่าจะเจอเรื่องที่แก้ได้",
      "ข้อไหนยังเดาอยู่ จดไว้ไปถามคนจริง",
    ],
    teach: "วิธีเขียนประโยคปัญหาที่ไม่มีวิธีแก้ปน และวิธีถามทำไม 5 ชั้น (5 Whys)",
  },
  2: {
    framework: {
      name: "เทียบกลุ่ม ใครเจอหนักสุด",
      idea: "วางกลุ่มคนที่เจอปัญหาไว้เทียบกัน แล้วใช้หลักฐานตัดสินว่ากลุ่มไหนเจอบ่อยและหนักกว่า",
      boxes: [
        { from: 0, slots: ["คนจริงคนที่ 1", "คนจริงคนที่ 2", "คนจริงคนที่ 3"] },
        { from: 1, slots: ["กลุ่ม ก: เจอบ่อยแค่ไหน หนักแค่ไหน หลักฐาน", "กลุ่ม ข: เจอบ่อยแค่ไหน หนักแค่ไหน หลักฐาน"] },
        { from: 2, slots: [] },
      ],
    },
    video: [LESSON.threeCircles],
    read: [],
    how: [
      "เขียนกลุ่มให้ชัดจนนึกหน้าคนจริงได้ เช่น บอกได้ว่าเขาเจอปัญหาตอนไหน",
      "เทียบอย่างน้อย 2 กลุ่ม แต่ละกลุ่มเจอบ่อยแค่ไหน หนักแค่ไหน แล้วรู้ได้ยังไง",
      "ตัดสินจากสิ่งที่ได้ยินจากคนจริง ไม่ใช่จากความรู้สึกของทีม",
      "เขียนให้ชัดว่ากลุ่มไหนที่ตอนนี้ยังไม่ทำให้",
    ],
    teach: "วิธีแบ่งกลุ่มคนที่เจอปัญหา และวิธีเทียบว่ากลุ่มไหนเจอบ่อยและหนักที่สุดจากหลักฐาน",
  },
  3: {
    framework: {
      name: "ตารางวิธีที่ใช้อยู่",
      idea: "จดวิธีที่คนใช้แก้ปัญหาอยู่ทุกวันนี้ ลองของคู่แข่งเอง แล้วดูว่าวิธีเดิมทำให้เขาเสียอะไร",
      boxes: [
        { from: 0, slots: ["วิธีที่ 1", "วิธีที่ 2", "วิธีที่ 3"] },
        { from: 1, slots: ["เจ้าที่ 1: ลองแล้วเป็นยังไง", "เจ้าที่ 2: ลองแล้วเป็นยังไง", "เจ้าที่ 3: ลองแล้วเป็นยังไง"] },
        { from: 2, slots: ["เสียเวลา", "เสียเงิน", "เสียแรง"] },
      ],
    },
    video: [LESSON.momTest],
    read: [],
    how: [
      "ถามคนจริงว่า \"ตอนนี้ทำยังไงอยู่\" การยอมทนไปเฉยๆ ก็นับเป็น 1 วิธี",
      "ลองใช้ของคู่แข่งเองอย่างน้อย 3 เจ้า แล้วจดสิ่งที่เจอ",
      "บอกเป็นตัวเลขให้ได้ว่าวิธีเดิมทำให้เสียเวลา เงิน หรือแรงเท่าไหร่",
    ],
    teach: "วิธีหาว่าตอนนี้คนแก้ปัญหากันเองยังไง (ทั้งคู่แข่งและวิธีทำเอง) และวิธีทำตารางเทียบ",
  },
  4: {
    framework: {
      name: "แผนที่ช่องว่าง",
      idea: "ดูตารางเทียบคู่แข่ง หาช่องที่ยังไม่มีใครทำดี แล้วเช็กว่ามีคนจริงบ่นถึงช่องนั้น",
      boxes: [
        { from: 0, slots: ["ที่มีคนทำดีแล้ว", "ที่ยังไม่มีใครทำดี (วงจุดของเราไว้)"] },
        { from: 1, slots: ["คนที่ 1", "คนที่ 2", "คนที่ 3"] },
        { from: 2, slots: [] },
      ],
    },
    video: [LESSON.sixSteps, LESSON.peopleToIdeas],
    read: [],
    how: [
      "เอาตารางจากสถานี 3 มาวาง แล้วแยกว่าเรื่องไหนมีคนทำดีแล้ว เรื่องไหนยังไม่มี",
      "วงจุดที่ยังไม่มีใครทำดีไว้ 1 จุด",
      "หาคำพูดจากคนจริง 3 คนที่บ่นถึงจุดนั้น",
      "ชี้ให้เห็นว่าจุดนี้อยู่ตรงไหนบนผังปัญหา (system map) ของทีม",
    ],
    teach: "วิธีหาช่องว่าง (white space) จากตารางเทียบคู่แข่ง และวิธีเช็กว่าช่องนั้นมีคนอยากได้จริง",
  },
};

/** The coach prompt's fixed parts. */
export const COACH_COPY = {
  me: "ฉันเป็นนักเรียนมัธยมในโครงการ SHIFT High กำลังทำโปรเจกต์แก้ปัญหาให้คนจริงกับทีม",
  rules:
    "ตอบเป็นภาษาไทย สั้นๆ ทีละขั้น และรอฉันตอบก่อนไปต่อ ห้ามเขียนคำตอบหรือทำงานแทนฉัน ถ้าฉันขอให้ทำให้ ให้ถามกลับจนฉันคิดเองได้ จบด้วยสิ่งที่ฉันควรทำวันนี้ 1 อย่าง",
} as const;
