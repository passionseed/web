import type { EvidenceZone } from "./contract";

/**
 * The "อ่านก่อนทำ" guide on each Elemental column: why the step matters, how
 * to do it in a few lines, and prompts that open ChatGPT ready to answer.
 * Prompts are the same for every team and carry nothing from the board: a
 * student fills in the blanks in the panel, and only what they typed goes out.
 *
 * [TH-REVIEW] Draft copy, 6 Dec. Needs the three-way Thai review in AGENTS.md
 * and Big's sign-off before it counts as final.
 */

/** Blanks a prompt can ask for. Each is filled once per board and reused, except `paste`. */
export const GUIDE_FIELDS = {
  target: { label: "กลุ่มคนที่เราช่วย", placeholder: "เช่น แม่ค้าตลาดนัดที่ขายออนไลน์ด้วย", multiline: false },
  problem: { label: "ปัญหาที่เขาเจอ", placeholder: "เช่น ตอบแชตลูกค้าไม่ทันตอนเปิดร้าน", multiline: false },
  prototype: { label: "ต้นแบบของเรา", placeholder: "เช่น LINE OA ที่ตอบคำถามราคาให้อัตโนมัติ", multiline: false },
  paste: { label: "วางโน้ตของทีม", placeholder: "คัดลอกโน้ตจากบอร์ดมาวางตรงนี้ (ไม่ใส่ชื่อหรือเบอร์ของใคร)", multiline: true },
} as const;
export type GuideField = keyof typeof GUIDE_FIELDS;

export type GuidePrompt = {
  /** What the student gets, as a verb phrase: the button's promise. */
  label: string;
  /** The prompt, with {field} blanks. */
  text: string;
};

export type ColumnGuide = {
  /** One line: what this step gets you. */
  why: string;
  /** How to do it, at most four short lines. */
  steps: string[];
  prompts: GuidePrompt[];
};

const MOM_TEST = "หลัก The Mom Test (Rob Fitzpatrick)";

export const COLUMN_GUIDES: Record<EvidenceZone, ColumnGuide> = {
  map: {
    why: "เห็นว่าปัญหาเกิดจากอะไร และไปกระทบใคร ก่อนไปคุยกับคนจริง",
    steps: [
      "เขียนปัญหาไว้ตรงกลาง 1 โน้ต",
      "ถามว่า \"ทำไมถึงเกิด\" เขียนสาเหตุไว้ทางซ้าย แล้วถามต่ออีกชั้น",
      "ถามว่า \"แล้วไงต่อ\" เขียนผลไว้ทางขวา",
      "ลากลูกศร สาเหตุ → ปัญหา → ผล อันไหนยังเดาอยู่ จดไว้ไปถามคนจริง",
    ],
    prompts: [
      {
        label: "ช่วยขุดสาเหตุ",
        text: "ทีมเรากำลังทำแผนที่ระบบ (system map) ของปัญหานี้: {problem} ที่ {target} เจอ ช่วยถาม \"ทำไม\" ต่อกัน 3 ชั้น เพื่อหาสาเหตุที่ซ่อนอยู่ ตอบเป็นข้อสั้น ๆ แล้วบอกด้วยว่าข้อไหนยังเป็นแค่การเดา ที่เราต้องไปถาม {target} ก่อน",
      },
      {
        label: "หาว่าใครเกี่ยวข้องบ้าง",
        text: "ปัญหา: {problem} ของ {target} ช่วยไล่ว่าใครบ้างที่เกี่ยวข้อง: คนที่เจอปัญหา คนที่ได้ประโยชน์จากที่มันเป็นอยู่ และคนที่เปลี่ยนมันได้ แต่ละกลุ่มได้อะไร เสียอะไร ตอบเป็นตารางสั้น ๆ",
      },
      {
        label: "ตรวจแผนที่ของทีม",
        text: "นี่คือแผนที่ปัญหาของทีมเรา (สาเหตุ → ปัญหา → ผล):\n{paste}\nช่วยชี้ว่าลูกศรไหนดูไม่สมเหตุสมผล และมีอะไรที่เรายังไม่รู้ ที่ควรไปถามคนจริง ตอบไม่เกิน 6 ข้อ",
      },
    ],
  },
  target: {
    why: "กลุ่มที่แคบพอ ทีมจะหาคนไปคุยได้จริงในสัปดาห์นี้",
    steps: [
      "เลือกกลุ่มที่บอกได้ว่าเจอปัญหาตอนไหน",
      "ต้องหาตัวจริงได้ และคุยได้อย่างปลอดภัย",
      "ไม่ใช่คนให้โจทย์ และไม่ใช่ทีมเราเอง",
    ],
    prompts: [
      {
        label: "ทำให้กลุ่มแคบลง",
        text: "ทีมเราอยากช่วย {target} เรื่อง {problem} ช่วยเสนอกลุ่มย่อย 5 กลุ่มที่เจาะจงกว่านี้ แต่ละกลุ่มบอกว่าเจอปัญหานี้ตอนไหนบ่อยที่สุด และนักเรียนมัธยมจะไปหาคุยได้ที่ไหนอย่างปลอดภัย",
      },
      {
        label: "หาที่เจอคนกลุ่มนี้",
        text: "ทีมเราเป็นนักเรียนมัธยม อยากคุยกับ {target} ที่เจอปัญหา {problem} อย่างน้อย 3 คนในสัปดาห์นี้ ช่วยคิดที่ที่จะเจอเขา (ออนไลน์และในชุมชน) และข้อความทักไปขอคุย 10 นาทีที่สุภาพและไม่ขายของ",
      },
    ],
  },
  interview: {
    why: "ถามแบบนี้ คนจะเล่าเรื่องจริง ไม่ใช่แค่พูดให้เราสบายใจ",
    steps: [
      "ถามถึงครั้งล่าสุดที่เกิดขึ้นจริง ไม่ถามว่า \"ถ้ามีจะใช้ไหม\"",
      "ยังไม่ต้องเล่าไอเดียของเรา ฟังมากกว่าพูด",
      "ถามต่อว่า \"แล้วตอนนั้นทำยังไง\" \"เสียเวลาหรือเงินไปเท่าไหร่\"",
      "คำชมไม่ใช่ข้อมูล จดสิ่งที่เขาทำจริงและคำพูดตรง ๆ",
    ],
    prompts: [
      {
        label: "เขียนคำถามสัมภาษณ์",
        text: `ช่วยเขียนคำถามสัมภาษณ์ 8 ข้อตาม${MOM_TEST} สำหรับคุยกับ {target} เรื่อง {problem} ทุกข้อต้องถามเรื่องที่เกิดขึ้นจริงแล้ว ห้ามถามว่าจะใช้ไหมหรือชอบไอเดียไหม และห้ามเล่าวิธีแก้ของเรา เขียนเป็นภาษาไทยแบบที่คุยกันจริง`,
      },
      {
        label: "เช็กคำถามของทีม",
        text: `นี่คือคำถามที่ทีมเราจะใช้สัมภาษณ์:\n{paste}\nตรวจตาม${MOM_TEST} ว่าข้อไหนชี้นำ ข้อไหนถามถึงอนาคต ข้อไหนทำให้เขาแค่พูดเอาใจ แล้วเขียนข้อนั้นใหม่ให้ดีขึ้น`,
      },
      {
        label: "ซ้อมสัมภาษณ์กับ AI",
        text: `สวมบทเป็น {target} ที่เจอปัญหา {problem} ให้ฉันซ้อมสัมภาษณ์ ตอบให้เหมือนคนจริง ไม่เล่าเยอะถ้าฉันไม่ถามต่อ ถ้าฉันถามชี้นำหรือถามถึงอนาคต ให้ตอบสุภาพแต่ไม่มีประโยชน์ พอฉันพิมพ์ว่า "จบ" ให้บอกว่าฉันถามดีตรงไหน และควรแก้ตรงไหนตาม${MOM_TEST}`,
      },
    ],
  },
  problem: {
    why: "สรุปที่เมนเทอร์เชื่อ เพราะทุกบรรทัดชี้กลับไปที่คนที่ทีมคุยมา",
    steps: [
      "ใช้คำของคนที่คุยด้วย ไม่ใช่คำของเรา",
      "ปัญหาที่ได้ยินซ้ำจากหลายคน สำคัญกว่าที่ได้ยินครั้งเดียว",
      "บอกได้ว่าตอนนี้เขาแก้ยังไง และยังไม่ดีตรงไหน",
    ],
    prompts: [
      {
        label: "สรุปจากโน้ตสัมภาษณ์",
        text: "นี่คือโน้ตจากการคุยกับ {target}:\n{paste}\nช่วยหาว่าปัญหาไหนถูกพูดถึงซ้ำมากที่สุด ตอนนี้เขาแก้ยังไง และยังไม่ดีตรงไหน แยกให้ชัดว่าอะไรเขาพูดจริง อะไรเป็นการตีความของเรา",
      },
      {
        label: "เช็กว่าสรุปเกินไปไหม",
        text: "สรุปปัญหาของทีมเรากับโน้ตที่ใช้สรุป:\n{paste}\nสรุปนี้มีหลักฐานจากโน้ตรองรับครบไหม ตรงไหนเกินจากที่ได้ยินมา และควรไปถามอะไรเพิ่ม",
      },
    ],
  },
  idea: {
    why: "เลือกสิ่งที่จะทำจากปัญหาที่ได้ยินจริง ไม่ใช่จากสิ่งที่อยากทำ",
    steps: [
      "1 โน้ต = 1 ฟีเจอร์ และบอกได้ว่าแก้ปัญหาไหนที่ได้ยินมา",
      "เหนือเส้นไม่เกิน 3 อย่าง ที่เหลือลากไปไว้ใต้เส้น",
      "เลือกอันที่ทำต้นแบบให้คนลองได้เร็วที่สุดก่อน",
    ],
    prompts: [
      {
        label: "ช่วยเลือก 3 อย่าง",
        text: "ปัญหาที่ได้ยินจากการคุยกับ {target}: {problem}\nไอเดียของทีมเรา:\n{paste}\nช่วยจัดลำดับว่าอันไหนแก้ปัญหาที่ได้ยินมาตรงที่สุด อันไหนทำต้นแบบให้คนลองได้ใน 2 วัน แล้วแนะนำว่าควรเก็บแค่ 3 อันไหน เพราะอะไร",
      },
      {
        label: "ต้นแบบที่ง่ายที่สุด",
        text: "ทีมเราอยากแก้ปัญหา {problem} ของ {target} ด้วย {prototype} ช่วยคิดวิธีทำต้นแบบที่ง่ายที่สุด 3 แบบ ที่คนลองใช้ได้จริงภายในวันเดียว เช่น กระดาษ Google Form หรือแชต โดยไม่ต้องเขียนโค้ด",
      },
    ],
  },
  test: {
    why: "เห็นว่าคนติดตรงไหน ก่อนที่จะเสียเวลาทำต่อ",
    steps: [
      "ให้เขาทำงานหลักเองจนจบ ห้ามบอกใบ้",
      "จดตรงที่เขาหยุด งง หรือถาม",
      "จบแล้วค่อยถามว่า \"ตรงไหนงงที่สุด\"",
      "แก้ทีละอย่าง แล้วให้คนใหม่ลองอีกรอบ",
    ],
    prompts: [
      {
        label: "เขียนสคริปต์ให้คนลอง",
        text: "ช่วยเขียนสคริปต์สั้น ๆ สำหรับให้ {target} ลองใช้ {prototype} มีงานหลัก 1 อย่างให้ทำเองจนจบ สิ่งที่เราพูดได้และห้ามพูดระหว่างที่เขาลอง และคำถามหลังลอง 4 ข้อที่ไม่ชี้นำ",
      },
      {
        label: "สรุปว่าควรแก้อะไรก่อน",
        text: "ผลจากการให้ {target} ลองใช้ {prototype}:\n{paste}\nช่วยหาว่าหลายคนติดตรงไหนเหมือนกัน และควรแก้อะไรก่อน 1 อย่าง เพราะอะไร",
      },
    ],
  },
  pitch: {
    why: "รู้ว่าเขาอยากได้จริงไหม จากสิ่งที่เขาทำ ไม่ใช่จากคำชม",
    steps: [
      "ให้ดูต้นแบบ แล้วดูว่าเขาทำอะไรต่อ",
      "สัญญาณจริงคือขอใช้ต่อ ส่งต่อให้คนอื่น หรือยอมเสียเวลาหรือเงินให้",
      "แค่ชมแล้วจบ ก็จดตามจริง",
    ],
    prompts: [
      {
        label: "แยกคำชมกับสัญญาณจริง",
        text: `นี่คือสิ่งที่คนพูดและทำหลังดู {prototype} ของเรา:\n{paste}\nตาม${MOM_TEST} ช่วยแยกว่าอะไรเป็นแค่คำชม อะไรเป็นสัญญาณว่าเขาอยากได้จริง (ขอใช้ต่อ ส่งต่อ ยอมเสียเวลาหรือเงินให้)`,
      },
      {
        label: "คิดคำขอปิดท้าย",
        text: "หลังให้ {target} ดู {prototype} ช่วยคิดคำขอปิดท้าย 3 แบบ ที่ทำให้รู้ว่าเขาอยากได้จริง เช่น ขอให้ลองใช้ต่ออาทิตย์หน้า หรือแนะนำคนที่เจอปัญหาเดียวกัน เขียนเป็นประโยคที่นักเรียนพูดได้เอง",
      },
    ],
  },
};

/** The blanks a prompt asks for, in the order they appear. */
export function promptFields(text: string): GuideField[] {
  const found: GuideField[] = [];
  for (const [, name] of text.matchAll(/\{(\w+)\}/g)) {
    if (name in GUIDE_FIELDS && !found.includes(name as GuideField)) found.push(name as GuideField);
  }
  return found;
}

/** The prompt with its blanks filled; a blank left empty reads as "…" so it is obvious in ChatGPT. */
export function fillPrompt(text: string, values: Partial<Record<GuideField, string>>): string {
  return text.replace(/\{(\w+)\}/g, (whole, name: string) => {
    if (!(name in GUIDE_FIELDS)) return whole;
    const value = values[name as GuideField]?.trim();
    return value ? value : "…";
  });
}

/** Longest prompt sent in a link; ChatGPT's own box takes the rest by paste. */
export const MAX_LINK_PROMPT = 4000;

/** A ChatGPT link that opens with the prompt filled in. */
export function chatgptUrl(prompt: string): string {
  return `https://chatgpt.com/?q=${encodeURIComponent(prompt.slice(0, MAX_LINK_PROMPT))}`;
}
