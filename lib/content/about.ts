/**
 * Copy for /about, in the home page's voice: Thai first, and as few words as
 * it takes (students scan, they don't read: Big, 2026-12-22). The team's
 * photo, a portfolio machine, three belief toys and our own pivot trail.
 *
 * Sources are passionseed/company-brain: company.md (what we do),
 * history.md (the trail, updated 2026-11-20), events.md, and PRODUCT.md (the
 * three things we hold to). No counts on purpose: the old page's 2,000+
 * students, 50+ organizations, 89% and 95% had no source, and the brain has
 * no student total yet (numbers.md). The machine's failure log is a labelled
 * example, never a real student's record.
 *
 * Copy rules: no em dashes, no น้อง, no ed-tech jargon. "|" inside a heading
 * marks a safe line break for phones (see Phrases).
 */

import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { SHIFT_COHORT_0, cohortPath } from "@/lib/content/shift-cohort";

export const ABOUT_META = {
  title: "เกี่ยวกับเรา",
  description:
    "PassionSeed ทำโปรแกรมสั้นๆ ให้นักเรียนไทยลงมือสร้างของจริงด้วยตัวเอง เลือกโจทย์เอง ให้คนจริงลองใช้ แล้วบันทึกว่าอะไรพังและแก้ยังไง",
};

export const ABOUT_HERO = {
  title: ["เราเชื่อว่าคนรุ่นใหม่", "ควรได้เลือกทาง|ของตัวเอง"],
  lede: "PassionSeed ทำโปรแกรมสั้นๆ ให้นักเรียนไทยลงมือสร้างของจริงด้วยตัวเอง",
  /** The team on stage at Demo Day, by its id on the public gallery page. */
  photoId: "12",
};

/** The portfolio machine: an AI-polished portfolio, then the real thing. */
export const ABOUT_MACHINE = {
  heading: "พอร์ตสวยหาง่าย ของจริงหายาก",
  /** The name tag's printed band, and the input's label. */
  nameLabel: "สวัสดี เราชื่อ",
  namePlaceholder: "ชื่อเล่น",
  /** Used when the name box is empty. */
  defaultName: "คุณ",
  makeButton: "ให้ AI ทำพอร์ตให้",
  realButton: "ดูว่าของจริงหน้าตาเป็นยังไง",
  againButton: "เริ่มใหม่",
  /** The machine's nameplate and its little screen, per phase. "|" marks a safe wrap. */
  brand: "เครื่องปั๊มพอร์ต",
  model: "AI-1000",
  lcd: {
    idle: { code: "READY", line: "ใส่ชื่อ|แล้วกดปุ่ม" },
    polished: { code: "DONE 3.0s", line: "ปั๊มซ้ำได้|อีกพันใบ" },
    real: { code: "ERROR", line: "ของจริง|เครื่องทำแทนไม่ได้" },
  },
  polished: {
    title: "พอร์ตโฟลิโอ",
    lines: [
      "เป็นผู้นำที่มีความคิดสร้างสรรค์",
      "ทำงานเป็นทีมได้ดีเยี่ยม",
      "มุ่งมั่นพัฒนาตัวเองอยู่เสมอ",
      "ใบเซอร์ค่ายที่เข้าร่วม 12 ใบ",
    ],
    footer: "Template #0417 · สร้างด้วย AI",
    caption: "กรรมการอ่านประโยคแบบนี้มาเป็นรอบที่พันแล้ว",
  },
  real: {
    title: "บันทึกจุดพัง",
    tag: "ตัวอย่าง",
    stamp: "ของจริง",
    lines: [
      { day: "วันที่ 1", text: "เลือกโจทย์เอง: แอปเตือนคุณยายกินยา" },
      { day: "วันที่ 4", text: "ส่งให้คนจริง 5 คนลองใช้" },
      { day: "วันที่ 5", text: "มี 3 ใน 5 คนหาปุ่มเริ่มไม่เจอ" },
      /** `tried` is the idea that came first, crossed out on the page. */
      { day: "วันที่ 6", tried: "ขยายปุ่มให้ใหญ่ขึ้น", text: "ย้ายปุ่มขึ้นบนสุด ลองใหม่ 4 ใน 5 คนหาเจอ" },
    ],
    caption: "ไม่สวยเท่า แต่ไม่ซ้ำใคร",
  },
};

/** Belief 1, as a toy: ask the mentor for the answer, get a question back. */
export const ABOUT_CHOOSE = {
  title: "เลือกเอง",
  askButton: "ขอคำตอบจากพี่เลี้ยง",
  askAgain: "ขออีกที",
  mentor: "พี่เลี้ยง",
  /** What the answer ball shows before anyone asks. */
  idle: "ถามมาเลย",
  /** "|" marks where a question may wrap inside the ball's small window. */
  questions: [
    "จะให้ใคร|ลองเป็น|คนแรก?",
    "พรุ่งนี้|จะทำส่วนไหน|ให้คนลอง|ได้ก่อน?",
    "จะดูยังไงว่า|คนลองแล้ว|ติดตรงไหน?",
    "ทำไมถึง|เลือก|โจทย์นี้?",
    "ถ้าต้องตัด|ออกครึ่งหนึ่ง|จะเก็บอะไรไว้?",
  ],
  /** {n} is how many questions they have collected. */
  tally: "ได้คำถามกลับมา {n} ข้อ แต่คำตอบยังต้องคิดเองอยู่ดี",
};

/** Belief 2, as a toy: send a slide and a rough prototype to real people. */
export const ABOUT_REALITY = {
  title: "ชนกับของจริง",
  options: { slide: "สไลด์สวย", proto: "ต้นแบบ|หน้าตาไม่สวย" },
  /** What is on the laptop's slide and the paper prototype. */
  slide: { title: ["นวัตกรรม", "เพื่อสังคม", "ยั่งยืน"], page: "1 / 24" },
  proto: { title: "เตือนกินยา", button: "เริ่ม" },
  sendButton: "ส่งให้คนจริงลอง",
  slideResult: "คนดูสไลด์ได้ แต่ไม่มีอะไรให้ลองใช้",
  protoFeedback: ["หาปุ่มเริ่มไม่เจอ", "อันนี้ใช้ได้จริงนะ", "ตัวหนังสือเล็กไป", "ขอใช้ต่อได้ไหม"],
  protoResult: "เจอ 2 จุดให้แก้ นี่แหละข้อมูลจริง",
};

/** Belief 3, as a toy: open the group room and watch builders join. */
export const ABOUT_ROOM = {
  title: "มีเพื่อนลงมือทำไปด้วยกัน",
  joinButton: "ดูตัวอย่างห้องแชทกลุ่ม",
  roomName: "แชทกลุ่ม",
  example: "ตัวอย่าง",
  today: "วันนี้",
  typing: "กำลังพิมพ์",
  /** The message box placeholder; the room name follows it. */
  composer: "พิมพ์ข้อความใน",
  /** What builders in the room are up to. Made-up nicknames, not real people. */
  messages: [
    { name: "แพร", time: "19:02", text: "สัมภาษณ์คนแรกอยู่" },
    { name: "ภูมิ", time: "19:05", text: "แก้บั๊กอยู่ ใครว่างช่วยดูหน่อย" },
    { name: "โอ๊ต", time: "19:11", text: "ปล่อยให้คนลองแล้ว!", link: { title: "แอปเตือนกินยา", meta: "ต้นแบบ · กดลองได้เลย" } },
    { name: "พี่ฟ้า", role: "พี่เลี้ยง", time: "19:12", text: "ลองตัดบางฟีเจอร์ออกดูไหม" },
  ],
  visible: "ทีมงานเข้าดูได้",
};

export interface AboutMilestone {
  when: string;
  title: string;
  href?: string;
  /** The turn in the road: gets the stamp. */
  pivot?: boolean;
}

/** company-brain history.md and events.md, oldest first. Years are Buddhist era. */
export const ABOUT_TRAIL = {
  heading: "เส้นทางของเรา",
  /** The transfer sign at the interchange, as Bangkok metro signs say it. */
  stamp: "เปลี่ยนสาย",
  /** The trail is drawn as two metro lines: the one we left, and the one we took. */
  lines: { before: "สายสอน", after: "สายลงมือทำ" },
  steps: [
    {
      when: "2568",
      title: "TechSeed",
      href: "/techseed",
    },
    {
      when: "2568",
      title: "งานกับพาร์ตเนอร์",
    },
    {
      when: "หลัง TechSeed #5",
      title: "เปลี่ยนทางมาเป็น SHIFT",
      pivot: true,
    },
    {
      when: "ก.พ.–มิ.ย. 2569",
      title: "The Next Decade Hackathon",
      href: "/hackathon/past/healthcare",
    },
    {
      when: "ก.ย. 2569",
      title: SHIFT_COHORT_0.name,
      href: cohortPath(SHIFT_COHORT_0),
    },
    {
      when: "ต.ค.–พ.ย. 2569",
      title: "SHIFT รุ่นออนไลน์ และ SHIFT High",
      href: "/shift",
    },
    {
      when: "ธ.ค. 2569",
      title: `${ELEMENTAL.edition} Hackathon`,
      href: "/hackathon/elemental?src=about",
    },
  ] satisfies AboutMilestone[],
};

/** For schools, partners and sponsors who read English. */
export const ABOUT_ENGLISH = {
  heading: "In English",
  body: "PassionSeed runs short, hands-on programs where Thai students build real projects and test them with real people.",
  contact: "Schools, partners and sponsors: talk to us.",
};
