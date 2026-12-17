/**
 * Words on the one page for SHIFT High and Request for Winners. Dates, price and rules are never
 * here: they come from ../facts.ts. Lines marked [TH-REVIEW] are new and wait for Big's yes; the
 * others were already on this site, with the file they come from.
 */
export const COPY = {
  tagline: "ส่งต่อ project สู่การใช้งานจริง",
  forWho: "สำหรับนักเรียนที่มี project อยู่แล้ว", // [TH-REVIEW]
  winnersHook: "ชนะการแข่งขันมา? เข้าร่วมฟรี", // [TH-REVIEW]
  notWinner: "ยังไม่เคยชนะ?", // [TH-REVIEW]
  why: {
    title: "สร้างด้วย AI ง่ายขึ้นมาก แต่ใช้งานจริงต้องมีมากกว่านั้น",
    body: "ทุกวันนี้ project ส่วนใหญ่สร้างให้เสร็จได้ง่ายด้วย AI ส่วนที่ยากคือการพาไปถึงการใช้งานจริง",
  },
  methods: {
    title: "4 วิธีที่ mentor พาทีมทำ", // [TH-REVIEW]
    example: "ตัวอย่าง",
  },
  risk: {
    en: "Riskiest Assumption Test",
    title: "ทดสอบข้อที่เสี่ยงที่สุดก่อน", // [TH-REVIEW]
    body: "ทุก project ตั้งอยู่บนเรื่องที่เราเชื่อไปเอง ถ้าข้อล่างสุดไม่จริง ข้อที่วางอยู่ข้างบนก็ล้มหมด", // [TH-REVIEW]
    /** Top of the pile to the bottom. Everything rests on the last one. [TH-REVIEW] */
    pile: ["มีรายได้พอให้ทำต่อ", "เขากลับมาใช้อีก", "ของเราแก้ปัญหาได้", "มีคนเจอปัญหานี้จริง"],
    first: "ทดสอบข้อนี้ก่อน", // [TH-REVIEW]
    /** The card a team fills in before testing (the mentoring plan of 29 Nov 2026, in the brain). [TH-REVIEW] */
    card: {
      title: "ตั้งเกณฑ์ผ่านก่อนเริ่มทดสอบ",
      rows: [
        ["เราเชื่อว่า", "ใคร"],
        ["จะ", "ทำอะไร"],
        ["ถือว่าจริง ถ้า", "กี่คน"],
        ["ภายใน", "วันไหน"],
      ],
    },
  },
  listen: {
    en: "Customer Discovery",
    title: "ฟังเรื่องจริง ไม่ใช่คำชม", // lib/content/shift-island.ts, quest 2
    body: "คุยกับคนที่เจอปัญหา 3 คนขึ้นไป ฟังเรื่องที่เกิดขึ้นจริง ไม่ใช่ความเห็นต่อไอเดีย", // quest 2 and the board's interview column
    bad: { q: "ถ้ามีแอปนี้ จะใช้ไหม", gets: "ได้แค่คำชม" }, // [TH-REVIEW]
    good: { q: "ครั้งล่าสุดที่เจอปัญหานี้ เกิดอะไรขึ้น", gets: "ได้เรื่องจริง แล้วถามต่อ" }, // [TH-REVIEW]
    /** lib/elemental/board/copy.ts, the interview note. */
    then: ["ตอนนี้แก้ยังไง", "วิธีนี้ยุ่งยาก เสียเวลา หรือเสียเงินแค่ไหน"],
  },
  loop: {
    en: "Build, Measure, Learn",
    title: "วนรอบ: ฟัง แก้ ลองใหม่", // lib/content/shift-island.ts, quest 5
    body: "ทำชิ้นเล็กที่สุดก่อน แล้วให้คนจริงเป็นคนบอกว่าต้องแก้อะไร", // [TH-REVIEW]
    steps: [
      { en: "Build", th: "สร้าง", body: "สร้างชิ้นเล็กที่สุด" }, // quest 4
      { en: "Measure", th: "วัด", body: "ให้เขาลองเองจนจบ ไม่บอกใบ้" }, // board copy, the test column
      { en: "Learn", th: "เรียนรู้", body: "แก้เรื่องที่เห็นบ่อยที่สุด" }, // quest 5
    ],
    goal: "เป้าหมายเดือนแรก",
  },
  money: {
    en: "Unit Economics",
    title: "ขายได้หนึ่งชิ้น ได้กำไรเท่าไร", // journey.ts
    body: "เอาราคาขายลบต้นทุนของหนึ่งชิ้น ก่อนคิดเรื่องขายให้ได้เยอะ", // [TH-REVIEW]
    price: "ราคาขาย",
    cost: "ต้นทุน",
    profit: "กำไร",
    loss: "ขาดทุน",
    good: "ต้นทุนต่ำกว่าราคา ขายเพิ่มแล้วไปต่อได้", // [TH-REVIEW]
    bad: "ต้นทุนเกินราคา ยิ่งขายยิ่งขาดทุน", // [TH-REVIEW]
  },
  example: "ตัวอย่าง project ที่ไปถึงการใช้งานจริง",
  calendar: "เจอกันวันไหน",
  winners: {
    title: "ชนะมาแล้ว อย่าให้ผลงานจบแค่บนเวที",
    line: "ทัก LINE @passionseed",
    form: "หรือกรอกฟอร์มสมัครฟรี", // [TH-REVIEW]
    /** What happens after the tap. The last two are what the free form already says. [TH-REVIEW] */
    steps: ["ทัก LINE ทีมงาน", "บอกว่าชนะรายการไหน", "รับลิงก์เข้า Discord"],
    elemental: "ทีมที่ได้รางวัลจาก Elemental Hackathon เข้าร่วมฟรี",
    contests: "รายการอื่นที่นับ",
    /** Shown until facts.ts says which contests count: a way to find out, not a promise. [TH-REVIEW] */
    askContest: "ชนะรายการอื่นมา ทัก LINE ถามทีมงานได้เลย",
  },
  faq: "ถามก่อนสมัคร",
} as const;

/** What a project still needs after it is built (Angpao's brief, 2026-12-16). */
export const NEEDS = [
  { title: "คนใช้จริง", body: "รู้ว่าใครคือคนใช้ และได้คุยกับเขาจริง" },
  { title: "ปัญหาที่มีอยู่จริง", body: "พิสูจน์ว่ามีคนเจอปัญหานี้จริง ไม่ใช่แค่เราคิดเอง" },
  { title: "Feedback ที่วนกลับมา", body: "ให้คนลองใช้ รับ feedback แล้วกลับมาแก้ ทำซ้ำไปเรื่อย ๆ" },
  { title: "ทางไปถึงคนใช้", body: "ทำให้คนที่ควรได้ใช้ รู้จักและเข้าถึงได้" },
  { title: "ใช้ได้ทุกวัน ไม่ใช่แค่วันเดโม", body: "ระบบไม่ล่ม และมีคนดูแลต่อหลังงานจบ" },
  { title: "เหตุผลให้ไปต่อ", body: "มีรายได้ ผู้สนับสนุน หรือทีมที่ตั้งใจทำต่อ" },
] as const;
