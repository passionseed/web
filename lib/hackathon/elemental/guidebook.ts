import type { ElementKey } from "./team-element";

/**
 * The Elemental guidebook (Angpao, 2026-12-04: "create guide book base on
 * slide"): the facts on the orientation deck of Fri 4 Dec, in the deck's
 * order. Only what the slides say. Left out on purpose: the problem owners'
 * longer statements and quotes (our summaries, not approved by them) and the
 * in-event-only media (Epigram News, ดุลยชล). A slide's "(fill in)" shows as
 * "แจ้งอีกครั้ง".
 *
 * DRAFT copy: every Thai string in this file.
 */

export const GUIDEBOOK_PATH = "/hackathon/elemental/guidebook";

export const TBA = "แจ้งอีกครั้ง";

export const GUIDE_SECTIONS = [
  { id: "about", label: "ภาพรวม" },
  { id: "elements", label: "5 ธาตุ" },
  { id: "awards", label: "รางวัล" },
  { id: "schedule", label: "ตารางงาน" },
  { id: "judging", label: "การตัดสิน" },
  { id: "help", label: "ขอความช่วยเหลือ" },
  { id: "qualifier", label: "รอบคัดเลือก" },
  { id: "workshops", label: "เวิร์กช็อป" },
  { id: "partners", label: "พาร์ทเนอร์" },
] as const;

export const ABOUT = {
  headline: "แข่งหาทางแก้ปัญหาสิ่งแวดล้อม ด้วยผลงานที่ช่วยคนจริงได้",
  stats: [
    { big: "5 วัน", small: "4–10 ธ.ค. ออนไลน์" },
    { big: "≤5 คน", small: "ต่อทีม" },
    { big: "ม.3–ม.6", small: "จากทั่วประเทศ" },
    { big: "48,000", small: "บาท มูลค่ารางวัลรวม" },
  ],
  rules: ["โจทย์คือ แก้ปัญหาสิ่งแวดล้อม", "สู้กับปัญหา ไม่กล่าวหาใคร"],
};

export type Person = { name: string; org: string };

export type GuideElement = {
  key: ElementKey;
  th: string;
  en: string;
  title: string;
  examples: string[];
  owners: Person[];
};

export const ELEMENTS_INTRO = "ตอนส่งผลงาน ให้ทีมเลือก 1 ธาตุ เราจะส่งผลงานให้กรรมการที่เชี่ยวชาญธาตุนั้นตัดสิน";

export const GUIDE_ELEMENTS: GuideElement[] = [
  {
    key: "earth",
    th: "ดิน",
    en: "Earth",
    title: "ขยะและดินที่ปนเปื้อน",
    examples: ["ขยะอิเล็กทรอนิกส์", "ขยะล้นเมือง", "ดินปนเปื้อนสารพิษ", "แหล่งฝังกลบที่รั่วซึม"],
    owners: [{ name: "ผศ.ดร.ประพัทธ์ พงษ์เกียรติกุล", org: "ภาควิชาวิศวกรรมสิ่งแวดล้อม มจธ." }],
  },
  {
    key: "water",
    th: "น้ำ",
    en: "Water",
    title: "น้ำเสียที่ไหลลงแม่น้ำ",
    examples: ["น้ำเสียจากโรงงาน", "สารเคมีในแหล่งน้ำดื่ม", "ไมโครพลาสติก", "น้ำเพื่อการเกษตร"],
    owners: [{ name: "มาลี พัฒนประสิทธิ์พร", org: "Mekong Youth Program · โฮงเฮียนแม่น้ำของ" }],
  },
  {
    key: "air",
    th: "ลม",
    en: "Air",
    title: "ฝุ่นและควันพิษในอากาศ",
    examples: ["ฝุ่น PM2.5", "ควันจากการเผาในที่โล่ง", "ไอเสียโรงงานใกล้ชุมชน", "การปล่อยคาร์บอน"],
    owners: [
      { name: "ดร.อุดม หงส์ชาติกุล", org: "สภาลมหายใจกรุงเทพ · Social Lab (Thailand)" },
      { name: "รศ.ดร.วราภรณ์ บุญเชียง", org: "คณบดี คณะสาธารณสุขศาสตร์ มช." },
    ],
  },
  {
    key: "fire",
    th: "ไฟ",
    en: "Fire",
    title: "ไฟและความร้อนที่ลุกลาม",
    examples: ["อัคคีภัยในโรงงานและอาคาร", "โกดังสารเคมี", "การเผาไร่และไฟป่าที่คุมไม่อยู่"],
    owners: [
      { name: "ดร.เจน", org: "ประธาน สภาลมหายใจกรุงเทพ" },
      { name: "กำนันตึ๋ง", org: "ประธาน สภาลมหายใจกาญจนบุรี" },
    ],
  },
  {
    key: "aether",
    th: "อีเธอร์",
    en: "Aether",
    title: "AI โซเชียล และเทคที่ทำร้ายเราแบบไม่รู้ตัว",
    examples: ["แอปที่ออกแบบให้เลื่อนไม่หยุด", "ข่าวปลอมและคลิป AI", "ดีปเฟก", "พลังงานที่ AI ใช้"],
    owners: [{ name: "พันธุ์ทิพา สุขสิริสรณ์ (พี่พา)", org: "นักวิจัยพฤติกรรมมนุษย์เชิงระบบ · Psyche Integration" }],
  },
];

export const AIR_MENTORS = "เมนเทอร์ธาตุลม: ปริศนา พรหมมา (สภาลมหายใจเชียงใหม่) และทีม AirGradient";

export const AWARDS = {
  total: "48,000 บาท",
  places: [
    { rank: "อันดับ 1", amount: "10,000 บาท", detail: "เงินสด 7,000 บาท + เครดิต Claude 3,000 บาท" },
    { rank: "อันดับ 2", amount: "5,500 บาท", detail: "เงินสด 3,000 บาท + เครดิต Claude 2,500 บาท" },
    { rank: "อันดับ 3", amount: "2,000 บาท", detail: "เครดิต Claude 2,000 บาท" },
  ],
  placesExtra: "+ Request for Winners",
  more: [
    { who: "ทีมชนะแต่ละธาตุ", what: "เครดิต Claude 500 บาท ทั้ง 5 ธาตุ" },
    { who: "AirGradient", what: "เครื่องวัดคุณภาพอากาศ 5 เครื่อง เครื่องละ 4,000 บาท สำหรับ 5 ทีมที่ AirGradient เลือก" },
    { who: "DHA Siamwalla", what: "ชุดเครื่องเขียน 20 ชุด (8,000 บาท) สำหรับคนที่มางานที่ CSII" },
  ],
  everyone: "ผู้เข้าร่วมทุกคนที่ส่งผลงาน ได้รับเกียรติบัตร",
};

export type ScheduleDay = { day: string; items: { time?: string; what: string }[] };

export const SCHEDULE: ScheduleDay[] = [
  { day: "ศ. 4 ธ.ค.", items: [{ time: "19:00", what: "เปิดงาน ทาง Google Meet" }] },
  {
    day: "ส. 5 ธ.ค.",
    items: [
      { time: "10:00", what: "เวิร์กช็อป สัมภาษณ์ และหากลุ่มลูกค้า" },
      { time: "19:00", what: "เวิร์กช็อป สร้างผลงาน" },
    ],
  },
  { day: "จ. 7 ธ.ค.", items: [{ time: "19:00", what: "เวิร์กช็อป การนำเสนอ" }] },
  { day: "อ. 8 ธ.ค.", items: [{ time: "19:00–21:00", what: "รอบคัดเลือก (Discord)" }] },
  { day: "พฤ. 10 ธ.ค.", items: [{ time: "18:00", what: "ส่งผลงาน" }] },
  { day: "ศ. 11 ธ.ค.", items: [{ what: "กรรมการตรวจผลงาน" }] },
  {
    day: "ส. 12 ธ.ค.",
    items: [
      { time: "13:00–17:00", what: "Demo Day ตึก CSII จุฬาฯ (ทีมที่ได้รับเชิญ)" },
      { what: "ประกาศผล" },
    ],
  },
];

export const SCHEDULE_NOTES = ["6–10 ธ.ค. สร้างผลงาน และทดสอบกับคนจริง", "ทุกคืน จนถึงวันส่งงาน: Campfire call ของทุกทีม"];

export type Criterion = { points: number; name: string; what: string; rubric: [string, string, string] };

export const CRITERIA: Criterion[] = [
  {
    points: 35,
    name: "ผลงานใช้งานได้",
    what: "สาธิตในคลิปว่าใช้งานได้จริง ใช้เครื่องมืออะไรก็ได้ และมีคนอยากใช้ต่อหลังจบงาน",
    rubric: [
      "มีแค่ไอเดีย หรือภาพจำลอง หรือมีฟีเจอร์เยอะที่ไม่มีใครขอ",
      "งานหลักใช้ได้ แต่ยังมีจุดขาด ฟีเจอร์ส่วนใหญ่ตอบปัญหาที่มีคนพูดถึง",
      "กรรมการเปิดลิงก์ แล้วทำงานหลักได้เอง ฟีเจอร์ไม่เกิน 3 อย่าง ผู้ใช้จริงทำได้เอง และอยากใช้ต่อ",
    ],
  },
  {
    points: 30,
    name: "หลักฐานจากคนจริง",
    what: "สัมภาษณ์และให้คนนอกทีมอย่างน้อย 3 คนลองใช้ บอกได้ว่าเขาพูดอะไร และผลงานช่วยเขาได้จริงไหม",
    rubric: [
      "เล่าลอย ๆ ไม่มีเวลา สถานที่ หรือการกระทำ หรือไม่ได้เปลี่ยนอะไรเลย",
      "คุยกับคนที่ใช่จริง และเปลี่ยนบางอย่าง แต่โยงไม่ได้ว่ามาจากคำพูดของใคร",
      "คนที่ใช่เสียเวลาหรือเงินกับวิธีแก้ขัดอยู่แล้ว และเห็นก่อน–หลังชัด: ก่อนเป็น X ผู้ใช้บอก Y ตอนนี้เป็น Z",
    ],
  },
  {
    points: 25,
    name: "เข้าใจปัญหา",
    what: "บอกได้ว่าใครเจอปัญหา เจอบ่อยแค่ไหน ทำไมยังไม่มีใครแก้ และจะทำอะไรต่อใน 4 สัปดาห์ถัดไป",
    rubric: [
      "เป็นแค่หัวข้อ ไม่ใช่ปัญหา เช่น “มลพิษไม่ดี” ไม่มีกลุ่มลูกค้าชัด",
      "ประโยคปัญหาชัด แต่กลุ่มลูกค้ากว้างไป หรือไม่มีขั้นต่อไป",
      "ลูกค้า 1 กลุ่ม งานที่เขาทำ ความเจ็บปวด และวิธีแก้ขัดวันนี้ ในประโยคเดียว พร้อมแผน 4 สัปดาห์",
    ],
  },
  {
    points: 10,
    name: "การนำเสนอ",
    what: "เล่าได้ชัดเจน ภายในเวลาที่กำหนด",
    rubric: [
      "ตามยาก ไม่เห็นหลักฐาน",
      "ชัด เรียงลำดับดี แต่หลักฐานซ่อนอยู่ หรือยังไม่ได้ pitch กับผู้ใช้จริง",
      "ปัญหา สาธิต สิ่งที่เปลี่ยน และขั้นต่อไป ชัดใน 3 นาที ผู้ใช้อย่างน้อย 1 คนลงมือทำจริง",
    ],
  },
];

export const SUBMIT = ["ส่งเป็นคลิป ไม่เกิน 3 นาที", "ส่งภายใน พฤ. 10 ธ.ค. 18:00"];

export const RUBRIC_NOTE = "คะแนน 2 และ 4 อยู่ระหว่างกลาง · ติ๊กครบ ไม่ได้แปลว่าได้ 5";

export const MENTOR_BOOKING = {
  title: "จองคุยกับเมนเทอร์ 30 นาที",
  steps: [
    { title: "เปิดหน้าจองเมนเทอร์", body: "บนเว็บ จากหน้าหลักของงาน" },
    { title: "เลือกเมนเทอร์และเวลา", body: "จองให้ทั้งทีม" },
    { title: "คุยกันทั้งทีม 30 นาที", body: "ในห้องของทีม ใน Discord" },
  ],
  goal: "เป้าหมาย: อย่างน้อย 2 ครั้งต่อทีม",
  href: "/hackathon/elemental/mentors",
  safety: "คุยกับเมนเทอร์ในห้องของทีม หรือห้องเสียงเท่านั้น ไม่ทักแชทส่วนตัว",
};

export const SPEAKER_QA = {
  title: "Q&A กลุ่มกับ speaker",
  lead: "ไม่ต้องจอง เข้าได้ทุกทีม · ทาง Google Meet",
  sessions: [
    { element: "ธาตุน้ำ", name: "EnLAW", org: "มูลนิธินิติธรรมสิ่งแวดล้อม · ทอล์ก พร้อม Q&A", when: "อา. 6 ธ.ค. 10:30–11:00" },
    { element: "ธาตุลม", name: "ปริศนา พรหมมา", org: "สภาลมหายใจเชียงใหม่", when: "อา. 6 ธ.ค. 16:30–17:30" },
    { element: "ธาตุน้ำ", name: "มาลี พัฒนประสิทธิ์พร", org: "โฮงเฮียนแม่น้ำของ · The Mekong School", when: "จ. 7 ธ.ค. 10:00–11:00" },
    { element: "ธาตุลม", name: "ทีม AirGradient", org: "เครื่องวัดคุณภาพอากาศ", when: "จ. 7 ธ.ค. 14:00–15:00" },
    { element: "ธาตุอีเธอร์", name: "พี่พา", org: "พันธุ์ทิพา สุขสิริสรณ์ · Psyche Integration", when: "อ. 8 ธ.ค. 19:00–20:00" },
    { element: "ธาตุลม", name: "รศ.ดร.วราภรณ์ บุญเชียง", org: "คณะสาธารณสุขศาสตร์ มช.", when: "พ. 9 ธ.ค. 17:00–18:00" },
  ],
};

export const DISCORD_HELP = {
  title: "คำถามสั้นๆ ถามใน Discord ได้เลย",
  lead: "ไม่ต้องรอนัด 30 นาที เช่น",
  examples: ["“สร้างเว็บยังไงดี”", "“สัมภาษณ์แบบนี้ ดีไหม”", "“แผนของเรา ใช้ได้ไหม”"],
  how: "ห้อง #ถามคำถาม-mentor กด Create ticket แล้วพิมพ์คำถาม",
  which: [
    { when: "คำถามสั้นๆ", where: "ticket ใน Discord" },
    { when: "เรื่องที่ต้องคุยนาน", where: "จองคุย 30 นาที ผ่านหน้าจองเมนเทอร์" },
  ],
};

export const QUALIFIER = {
  when: "อ. 8 ธ.ค. 19:00–21:00 น.",
  rows: [
    { label: "สถานที่", value: "Discord · ห้อง ⏳ Waiting ในหมวด ⚖️ Judging (ไม่ต้องเดินทาง)" },
    { label: "คัดเลือก", value: "20 ทีม ไป Demo Day ส. 12 ธ.ค." },
    { label: "รูปแบบ", value: "นำเสนอทีมละ 5 นาที · เวลาและห้องของทีม ส่งในห้องแชตของทีม" },
    { label: "ใครไม่ต้องมา", value: "ทีมที่ได้คุยกับเมนเทอร์แล้ว ไม่จำเป็นต้องมา" },
  ],
};

export interface WorkshopRecording {
  title: string;
  /** Length as m:ss. */
  length: string;
  /** Unlisted video on the Passion Seed YouTube channel. */
  url: string;
}

export interface Workshop {
  when: string;
  title: string;
  body: string;
  /** Short lessons cut from the recording, in order. */
  recordings?: readonly WorkshopRecording[];
}

/** The 5, 6 and 7 Dec recordings, cut into short lessons (the same videos the Island lessons play). */
export const WORKSHOPS: { title: string; items: readonly Workshop[]; notes: readonly string[] } = {
  title: "เวิร์กช็อปสด 3 ครั้ง",
  items: [
    {
      when: "ส. 5 ธ.ค. · 10:00",
      title: "สัมภาษณ์ และหากลุ่มลูกค้า",
      body: "หาคนที่เจอปัญหาจริง แล้วถามให้ได้ความจริง",
      recordings: [
        { title: "ไอเดียเจ๋งแค่ไหน ก็ไม่มีความหมาย ถ้าแก้ปัญหาที่ไม่มีใครมีจริง", length: "3:42", url: "https://youtu.be/c_pQcSlqZl4" },
        { title: "หาคนจาก 3 วง", length: "3:36", url: "https://youtu.be/p525QCoWBGw" },
        { title: "Mom Test: ถามยังไงให้ได้ความจริง", length: "4:22", url: "https://youtu.be/aURPS4LRcMw" },
        { title: "จากเรื่องที่ได้ยิน สู่ไอเดีย", length: "4:19", url: "https://youtu.be/1Mf0i5RWzSc" },
        { title: "มีไอเดียแล้ว ทดสอบก่อนสร้าง", length: "1:50", url: "https://youtu.be/GLTVAYiV7ow" },
        { title: "สรุป: 6 ขั้น จากระบบ ถึงไอเดีย", length: "2:03", url: "https://youtu.be/ddiikU_agtQ" },
      ],
    },
    {
      when: "ส. 5 ธ.ค. · 19:00",
      title: "สร้างผลงาน ทำเว็บแอป",
      body: "จากปัญหาที่ได้ยิน ไปเป็นผลงานที่ลองใช้ได้",
      recordings: [
        { title: "มีแค่แท็บเล็ต ก็ทำแอปได้: AI Studio กับ v0", length: "2:00", url: "https://youtu.be/10t_ylj0oz4" },
        { title: "มีคอม: ติดตั้ง OpenCode กับ SeedStack", length: "3:14", url: "https://youtu.be/e9c0DQdP5w0" },
        { title: "ทำเว็บให้สวย แก้ แล้วแชร์ลิงก์", length: "4:18", url: "https://youtu.be/PLXIuNQSzCg" },
      ],
    },
    {
      when: "อา. 6 ธ.ค. · 10:30",
      title: "ทอล์กพิเศษจาก EnLAW",
      body: "มูลนิธินิติธรรมสิ่งแวดล้อม · ทอล์กออนไลน์ พร้อม Q&A",
      recordings: [
        { title: "คลิตี้ / สายธารแห่งเวลา / สายธารแห่งชีวิต", length: "4:56", url: "https://youtu.be/p2bZXXqQ3oA" },
        { title: "สายน้ำคือระบบนิเวศที่เชื่อมต่อ", length: "4:50", url: "https://youtu.be/VY3pbPxiNZM" },
        { title: "เก็บข้อมูลพยานหลักฐาน", length: "2:26", url: "https://youtu.be/qfOm8BeR56A" },
        { title: "การแก้ไขปัญหาเรื่องสิ่งแวดล้อมมันใช้เวลานานมาก", length: "4:59", url: "https://youtu.be/Ggoa_RPrVzs" },
        { title: "ชุมชนเองก็ต้องไปคุยกับท้องถิ่น", length: "2:34", url: "https://youtu.be/nbzPhiK_Jdg" },
        { title: "ไม่ใช่การผลักภาระเหล่านี้มาอยู่ที่ภาคประชาชนอย่างเดียว", length: "2:16", url: "https://youtu.be/Krm9fcvAsuU" },
        { title: "นอกจากปัญหาสารปนเปื้อนในน้ำแล้ว ยังมีปัญหาอื่นที่เกี่ยวข้องกับน้ำไหม", length: "1:52", url: "https://drive.google.com/file/d/1W-eHDbyGRi3-rNqYlm-x0aggur55lcmB/view" },
        { title: "สถานที่ที่ไม่มีโซเชียล ไม่มีหน่วยงานรัฐ รัฐบาลจะรับรู้ผลกระทบนี้ยังไง", length: "2:50", url: "https://drive.google.com/file/d/1OiCK58Bx2-lo1Wkhm-FnqG_sInitMgPD/view" },
        { title: "ปัญหาเกี่ยวกับเกษตรกรในพื้นที่รับน้ำรอบกรุงเทพ เช่น อยุธยาและนครนายก", length: "2:11", url: "https://drive.google.com/file/d/1xHs7yUAZcVvtThXHlUYElq6tIOQmY4jp/view" },
        { title: "เรื่องน้ำมีปัญหาเยอะมาก อยากให้เลือกมาหนึ่งปัญหาที่อิมแพคที่สุดตอนนี้", length: "3:47", url: "https://drive.google.com/file/d/1LVuj-MV8GsYLvyTPLCDGa9Uz9FpKM7gF/view" },
        { title: "เปิดแอปเป็นแมป ทำยังไงให้เรื่องมันใหญ่จนหน่วยงานที่เกี่ยวข้องต้องมาแก้", length: "1:46", url: "https://drive.google.com/file/d/19xGoboUrZ_L8OQNJz3V4yub0wHJlqV-b/view" },
        { title: "บ้านที่ไม่ค่อยมีเงินเขาจะหาน้ำที่มันสะอาดที่ไหน", length: "1:53", url: "https://drive.google.com/file/d/1Dpv_n1TZweO-TA93fda45H5wUCxttBQP/view" },
        { title: "ความล้มเหลวของรัฐบาลหรือเปล่าที่กฎหมายหละหลวม คนตัวเล็กๆ ช่วยอะไรได้", length: "1:52", url: "https://drive.google.com/file/d/1dBccW_e_8BnOEtXQABbUnFDy8-xufAfR/view" },
        { title: "ข้อมูลของภาคเอกชนอื่นๆ เราสามารถเข้าถึงได้ไหม ต้องไปขอจากส่วนไหน", length: "0:59", url: "https://drive.google.com/file/d/1-iHOp5s1MhFShPPqxmDfVBIMCoEo9m6c/view" },
      ],
    },
    {
      when: "อา. 6 ธ.ค. · 16:30",
      title: "ทอล์กพิเศษจากสภาลมหายใจเชียงใหม่",
      body: "ปริศนา พรหมมา · ทอล์กออนไลน์ พร้อม Q&A",
      recordings: [
        { title: "แหล่งกำเนิดใหญ่ของเชียงใหม่", length: "4:58", url: "https://youtu.be/gjw_NmapFd4" },
        { title: "เราต้องมาแยกแยะและจัดระเบียบ", length: "3:26", url: "https://drive.google.com/file/d/1SvMUK6KX8f9TgEPivAZDUTi1CsDBXoZ7/view" },
        { title: "ที่ยังมีปัญหาอยู่คือข้าวโพด", length: "4:50", url: "https://drive.google.com/file/d/19mIsd741WmZLVmBAej5XTpxe_5FVztOd/view" },
        { title: "เราใช้แอปพลิเคชันไฟดี มาตั้งแต่ปี 64", length: "4:52", url: "https://drive.google.com/file/d/1I0TJXh6pcH5_It5E4tn5SMJBRQy0utpX/view" },
        { title: "ห้ามอย่างเดียว ถ้าเราไม่เข้าใจแรงจูงใจเขา", length: "3:43", url: "https://drive.google.com/file/d/14ApuO_MtIgErNkUzSUJo0kGHjG9TcyPB/view" },
        { title: "กลไกทางการเงินที่จะให้ชุมชนเขาได้มีกองทุน", length: "4:58", url: "https://drive.google.com/file/d/1fX1ySgFFGaEAOBkeOppINUxLEuO4q7Ue/view" },
        { title: "อาสาสมัครดูแลไฟป่าจิตอาสา", length: "4:57", url: "https://drive.google.com/file/d/1UFNWDOV3DaPUf936FKHwWCvhzPmElR4r/view" },
        { title: "ทำงานกับฝั่งพม่าและลาวซึ่งมีควันข้ามแดน", length: "2:13", url: "https://drive.google.com/file/d/1CB9e65Tw6NWOWwEboPLZmtVqH6w48OjR/view" },
        { title: "ต้องไม่มีจุดความร้อน เป็นหมู่บ้านปลอดการเผา", length: "4:02", url: "https://drive.google.com/file/d/1LbWgo48cRMPNuotQEsrdIlHRBaiIHQ6X/view" },
        { title: "ดูข้อมูลดาวเทียม จุดความร้อน ค่าคุณภาพอากาศ พื้นที่เผาไหม้", length: "2:15", url: "https://drive.google.com/file/d/1codToLSMB6bT-RKaofNkhviV6Fjm83Kg/view" },
      ],
    },
    {
      when: "จ. 7 ธ.ค. · 10:00",
      title: "Q&A กับโฮงเฮียนแม่น้ำของ",
      body: "มาลี พัฒนประสิทธิ์พร · เจ้าของโจทย์ ธาตุน้ำ · Q&A ออนไลน์",
      recordings: [
        { title: "ทำไมพวกเราต้องตรวจวัดคุณภาพน้ำเองด้วย", length: "4:42", url: "https://youtu.be/8gB-RGDEfGg" },
        { title: "ถ้าเหมืองมันไม่ปิดไป มันก็ยังไหลมา", length: "4:22", url: "https://youtu.be/BKr2wVh2O-o" },
        { title: "มันเข้ามาสู่ห่วงโซ่ของอาหารแล้ว", length: "4:52", url: "https://youtu.be/b1ft4jxKvFE" },
        { title: "จากความตื่นตระหนก เป็นความเข้าใจ และไปสู่ความตระหนัก", length: "4:42", url: "https://youtu.be/5-ZizUq5ZbA" },
        { title: "เครื่องกรองกับชุดตรวจน้ำ เครื่องมือ 2 ขาที่ต้องไปด้วยกัน", length: "4:21", url: "https://youtu.be/IoPZkgKfRZM" },
        { title: "พลังงานสีเขียวที่ไม่สะอาดจริง และสารพิษที่กลับมาถึงเรา", length: "4:46", url: "https://youtu.be/JkuoslkO4O4" },
      ],
    },
    { when: "จ. 7 ธ.ค. · 19:00", title: "การนำเสนอ (Pitching)", body: "โดย DooDee Future" },
  ],
  notes: ["เรียนเองได้ตลอดสัปดาห์ และถามได้ในฟอรัมถาม-ตอบ"],
};

export const PARTNERS: Person[] = [
  { name: "สภาลมหายใจกรุงเทพ", org: "เจ้าของโจทย์ ธาตุลม และธาตุไฟ" },
  { name: "สภาลมหายใจกาญจนบุรี", org: "เจ้าของโจทย์ ธาตุไฟ" },
  { name: "โฮงเฮียนแม่น้ำของ", org: "The Mekong School · เจ้าของโจทย์ ธาตุน้ำ" },
  { name: "มูลนิธินิติธรรมสิ่งแวดล้อม", org: "EnLAW · ทอล์กออนไลน์ พร้อม Q&A อา. 6 ธ.ค. 10:30" },
  { name: "Doodee Future", org: "เวิร์กช็อป การนำเสนอ" },
  { name: "CSII จุฬาฯ", org: "สถานที่จัด Demo Day" },
];
