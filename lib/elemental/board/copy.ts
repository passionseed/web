import type { EvidenceZone } from "./contract";

/**
 * Thai copy drawn into each team's board. Every line went through five rounds
 * of student-persona testing and the Cursor (proofread) and Codex (logic)
 * review in AGENTS.md (4 Dec); Big signs off. Columns, starters and templates are
 * drawn once, when the board is made; changing them here only reaches boards
 * made afterwards. "…" marks a blank for the team to type over.
 */
export const BOARD_COPY: {
  flow: string;
  header: (label: string) => string;
  columns: Record<EvidenceZone, { title: string; line: string; note: string }>;
  /** How many copies of the column's note the board starts with. */
  starterCount: Record<EvidenceZone, number>;
  prototype: string;
  change: string;
  /** The problem map's starters: the problem in the middle, causes before it, effects after it, and who else is involved. */
  map: { core: string; cause: string; effect: string; others: string };
  parked: string;
  /** How a team uses its board, said where they find it: the pinned message in their channel, and the home card. */
  use: { quote: string; meeting: string; onsite: string };
  staff: { quiet: string; nudges: string[] };
} = {
  // [TH-REVIEW] under the plot label: the order the week runs in.
  flow: "ทำแผนที่ปัญหา → ฟังคน → สรุปปัญหา → คิดทางแก้ → ให้ลอง → ดูว่าเขาอยากได้ไหม",
  // The plot label only, never a project or a person.
  header: (label: string) => label,
  columns: {
    // [TH-REVIEW] Big, 4 Dec: "still don't know exactly what problem, and no system map of problem".
    map: {
      title: "แผนที่ปัญหา",
      line: "สิ่งที่ทีมคิดว่าเกิดขึ้น ก่อนไปคุยกับคนที่เจอปัญหา · ลากลูกศรจากสาเหตุไปหาผล",
      note: "สาเหตุ: …",
    },
    // [TH-REVIEW] title, the grey line under it, and the note "+ เพิ่ม" adds (also the starter note).
    target: {
      title: "คนที่เราช่วย",
      line: "ใคร เจอปัญหาตอนไหน (คนที่ใช้จริง ไม่ใช่คนให้โจทย์)",
      note: "กลุ่มคน: …\nปัญหาที่เขาเจอ: …\nเจอปัญหาตอนไหน: …",
    },
    // [TH-REVIEW]
    interview: {
      title: "คุยกับคนจริง",
      line: "คุยกับคนกลุ่มนี้อย่างน้อย 3 คน · ไม่ใส่ชื่อ ชื่อเล่น หรือช่องทางติดต่อ · เขายังไม่มีวิธีแก้ก็จดตามจริง",
      note: 'คนที่คุย (เป็นคนแบบไหน ไม่ใส่ชื่อ): …\nครั้งล่าสุดที่เจอปัญหา: …\nตอนนี้แก้ยังไง: …\nวิธีนี้เสียเวลาหรือเงินแค่ไหน: …\nเขาพูดว่า: "…"',
    },
    // [TH-REVIEW]
    problem: {
      title: "สรุปปัญหา",
      line: "สรุปจากที่คุยมา เติมให้ครบทุกบรรทัด · เอาช่องนี้ไปคุยกับเมนเทอร์",
      note: "กลุ่มคน: …\nต้องทำอะไร: …\nติดที่: …\nตอนนี้แก้ด้วย: …\nที่ยังไม่ดีคือ: …",
    },
    // [TH-REVIEW]
    idea: {
      title: "ฟีเจอร์ที่จะทำ",
      line: "เหนือเส้นไม่เกิน 3 อย่าง 1 โน้ต = 1 อย่าง · ไอเดียที่ยังไม่ทำ ลากไปใต้เส้น · เอาช่องนี้ไปคุยกับเมนเทอร์",
      note: "ฟีเจอร์: …\nแก้ปัญหาที่คนที่คุยเล่า: …",
    },
    // [TH-REVIEW] the note here matches the /tester note (bot/src/elemental/copy/tester.ts noteText).
    test: {
      title: "ให้เขาลองใช้",
      line: "ให้คนที่เราช่วยลองงานหลักเองโดยไม่ช่วย · คนละ 1 โน้ต จาก + เพิ่ม หรือ /tester ใน Discord",
      note: 'คนที่ลอง (เป็นคนแบบไหน ไม่ใส่ชื่อ): …\nงานหลักที่ให้ลอง: …\nทำเองจนเสร็จไหม (ลบคำที่ไม่ใช่): เสร็จ / ไม่เสร็จ\nเขาพูดว่า: "…"\nเราจะแก้: …',
    },
    // [TH-REVIEW]
    pitch: {
      title: "เขาอยากได้ไหม",
      line: "ให้ 3 คนที่น่าจะใช้ดูต้นแบบของเรา แล้วจดตามจริงว่าเขาทำอะไรต่อ",
      note: "คนที่ดู (เป็นคนแบบไหน ไม่ใส่ชื่อ): …\nดูจบแล้ว เขาทำอะไร: …",
    },
  },
  starterCount: { map: 0, target: 1, interview: 3, problem: 1, idea: 1, test: 1, pitch: 3 },
  // [TH-REVIEW] the first starter in the test column: where the prototype is.
  prototype: "ต้นแบบที่ให้ลอง (ลิงก์หรือรูป): …",
  // [TH-REVIEW] the second: the change made after feedback.
  change: "ก่อนแก้ → หลังแก้ (เขียนหลังแก้เสร็จ)\nก่อนแก้: …\nหลังแก้: …\nแก้เพราะตอนลองเจอว่า: …",
  // [TH-REVIEW] the problem map's starters.
  map: {
    core: "ปัญหา (คนกลุ่มไหน เจออะไร): …",
    cause: "สาเหตุ: …",
    effect: "ผลที่ตามมา: …",
    others: "มีกลุ่มไหนเกี่ยวข้องอีก: …",
  },
  // [TH-REVIEW] under the line in the features column.
  parked: "ไอเดียที่ยังไม่ทำ",
  use: {
    // Big's own words (4 Dec), shown as a quote under the PassionSeed icon.
    quote: "ใช้บอร์ดนี้ทำงานและอัปเดตงานจะทำให้เราเข้าใจโจทย์และทำ Product ไปได้ทุกครั้งมากขึ้นครับ",
    // [TH-REVIEW] Big, 4 Dec: the board is the team's meeting place; teams who want to come onsite should keep it updated.
    meeting: "ประชุมทีมก็เปิดบอร์ดนี้ จดลงช่องไปพร้อมกันได้เลย",
    // [TH-REVIEW]
    onsite: "ทีมที่อยากมาออนไซต์ อัปเดตบอร์ดบ่อย ๆ นะ",
  },
  // [TH-REVIEW] staff page: a board with no edits for 24 hours, and two nudges staff may paste to the team.
  staff: {
    quiet: "ไม่มีการแก้ไขบอร์ดมาอย่างน้อย 24 ชม.",
    nudges: [
      "บอร์ดนิ่งมาครบวันแล้ว ทีมติดอยู่ตรงไหนไหม? ทักมาคุยกันได้เลย",
      "ถ้าทีมไปคุยหรือลองทำอะไรมาแล้ว โยนโน้ตคร่าว ๆ ลงบอร์ดได้เลย ไม่ต้องรอให้สวย",
    ],
  },
};
