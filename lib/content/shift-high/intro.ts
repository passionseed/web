/**
 * The first-visit intro to the SHIFT High map, and the few lines on the map that explain it.
 * Teaching order (Big, 2026-12-19): first the stages and the map, then that each team gets its own
 * path from where it is. Draft copy awaiting Big's approval: edit it here.
 */
export type IntroArt = "zones" | "route" | "mentor";

export type IntroStep = {
  title: string;
  body: string;
  /** Which picture from the map's own art goes with it. */
  art: IntroArt;
};

export const MAP_INTRO: { steps: IntroStep[]; next: string; done: string; skip: string; reopen: string } = {
  steps: [
    {
      title: "4 ช่วงที่ทุกสตาร์ทอัปต้องผ่าน",
      body: "ปัญหา → ทางแก้ → ตลาด → Scale (โตให้ได้มากขึ้น)",
      art: "zones",
    },
    {
      title: "แผนที่ 12 สถานี",
      body: "ไม่ใช่ของที่ต้องทำให้ครบใน 7 วัน ตลอด SHIFT High ทีมจะค่อยๆ เดินทีละสถานี และข้ามแถบดาวเคราะห์น้อยเมื่อพร้อม",
      art: "route",
    },
    {
      title: "แต่ละทีมมีเส้นทางของตัวเอง",
      body: "เมนเทอร์ช่วยดูว่ายานของทีมอยู่ตรงไหน แล้วเลือกภารกิจที่เหมาะกับทีมทุกสัปดาห์",
      art: "mentor",
    },
  ],
  next: "ถัดไป",
  done: "ดูแผนที่",
  skip: "ข้าม",
  reopen: "แผนที่นี้คืออะไร",
};

/** Said once on every skill sheet and under a station's skills, next to the level rings. */
export const LEVEL_RULE = "ได้เลเวลเมื่อเมนเทอร์เห็นหลักฐานจริง ไม่ใช่จากการดูคลิป";

/** For signed-out readers, in place of a ship of their own. */
export const SIGN_IN_TO_SEE_SHIP = "ล็อกอินเพื่อดูว่าทีมคุณอยู่สถานีไหน";

/** How the team's station is chosen. Only for signed-in students, who have a ship to place. */
export const SHIP_RULE = { before: "ยานของทีมจะไปจอดที่", em: "สถานีแรกที่ทีมยังตอบไม่ได้" };

/** Marks the rocket a signed-out reader sees, so it is not mistaken for their own. */
export const SAMPLE_SHIP = "ตัวอย่าง";
