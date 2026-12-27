/**
 * The first-visit intro to the SHIFT High map, and the few lines on the map that explain it.
 * Teaching order (Big, 2026-12-19): first the stages and the map, then that each team gets its own
 * path from where it is. Draft copy awaiting Big's approval: edit it here.
 */
export type IntroArt = "zones" | "route" | "mentor";

export type IntroStep = {
  /** The whole card's words: one line, the picture does the rest. */
  title: string;
  /** Which picture from the map's own art goes with it. */
  art: IntroArt;
  /** Optional small line under the title. */
  note?: string;
};

const PACE_NOTE = "เร็วหรือช้าขึ้นกับโปรเจกต์และจังหวะของแต่ละทีม";

/** Copy by Big (2026-12-19). */
export const MAP_INTRO: { steps: IntroStep[]; next: string; done: string; skip: string; reopen: string } = {
  steps: [
    { title: "4 ช่วงสู่ความสำเร็จของ startup", art: "zones" },
    { title: "12 สถานี ทำกันไปยาวๆ", art: "route" },
    { title: "พี่ๆ ที่ผ่านมาแล้ว\nช่วยดูแลทุกทีม\nตามความต้องการที่ต่างกัน", art: "mentor", note: PACE_NOTE },
  ],
  next: "ถัดไป",
  done: "ดูแมพแล้วลุย!",
  skip: "ข้าม",
  reopen: "แผนที่นี้คืออะไร",
};

/**
 * Each team learns at its own pace (Big, 2026-12-20, in his words: "personalized learning pace for each
 * team; fast or slow depends on how hard the project is and the team's learning pace; we mentor them
 * the best way possible"). Thai DRAFT from Big's words, awaiting his edit. Shown under the map's title
 * and under intro card 3.
 */
export const PACE = "แต่ละทีมไปตามจังหวะของตัวเอง เร็วหรือช้าขึ้นกับความยากของโปรเจกต์และจังหวะการเรียนของทีม พี่ๆ ดูแลแต่ละทีมในแบบที่ดีที่สุดสำหรับทีมนั้น";

/** Said once on every skill sheet and under a station's skills, next to the level rings. */
export const LEVEL_RULE = "Level up ตามสิ่งที่เราทำจริง";

/** For signed-out readers, on the launch button that takes them to the SHIFT High payment form. */
export const JOIN_AND_FLY = "เข้าร่วมแล้วบินไปด้วยกัน";

/**
 * How the team's ship moves. Big, 21 Dec: every team starts at the first station together, answers
 * on its team whiteboard, and moves on only when a mentor approves (PS-343). Thai DRAFT for Big.
 */
export const SHIP_RULE = { before: "ทุกทีมเริ่มที่สถานีแรกพร้อมกัน", em: "ตอบคำถามบนไวท์บอร์ดของทีม พี่ๆ ตรวจผ่านแล้วยานจึงไปต่อ" };

/** Marks the rocket a signed-out reader sees, so it is not mistaken for their own. */
export const SAMPLE_SHIP = "ตัวอย่าง";
