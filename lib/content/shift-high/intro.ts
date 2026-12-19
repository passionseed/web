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
};

/** Copy by Big (2026-12-19). */
export const MAP_INTRO: { steps: IntroStep[]; next: string; done: string; skip: string; reopen: string } = {
  steps: [
    { title: "4 ช่วงสู่ความสำเร็จของ startup", art: "zones" },
    { title: "12 สถานี ทำกันไปยาวๆ", art: "route" },
    { title: "พี่ๆ ที่ผ่านมาแล้ว\nช่วยดูแลทุกทีม\nตามความต้องการที่ต่างกัน", art: "mentor" },
  ],
  next: "ถัดไป",
  done: "ดูแมพแล้วลุย!",
  skip: "ข้าม",
  reopen: "แผนที่นี้คืออะไร",
};

/** Said once on every skill sheet and under a station's skills, next to the level rings. */
export const LEVEL_RULE = "Level up ตามสิ่งที่เราทำจริง";

/** For signed-out readers, on the launch button that takes them to log in. */
export const JOIN_AND_FLY = "เข้าร่วมแล้วบินไปด้วยกัน";

/** How the team's station is chosen. Only for signed-in students, who have a ship to place. */
export const SHIP_RULE = { before: "ยานของทีมจะไปจอดที่", em: "สถานีแรกที่ทีมยังตอบไม่ได้" };

/** Marks the rocket a signed-out reader sees, so it is not mistaken for their own. */
export const SAMPLE_SHIP = "ตัวอย่าง";
