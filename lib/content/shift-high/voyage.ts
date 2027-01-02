/**
 * The voyage: loops are how a team learns, planets are what it learns (Big, 27 Dec 2026). A PREVIEW for
 * Big, shown on pull request previews only; the live map still runs on ./stations.ts.
 * What is agreed and what is a draft: docs/features/shift-high-voyage.md.
 *
 * Everything Big may want to change sits here: loop 1, the limits and the words. The questions and checks
 * are those of the 7 stops on #802 and #806. Every Thai line is a DRAFT until Big rewrites it.
 */
import type { Stop } from "./stops";

/** Loop 1 is ours, and easy. From loop 2 the team picks everything. */
export const FIRST_LOOP: { question: string; way: FindOut; planets: readonly number[] } = {
  question: "เรื่องที่เราอยากแก้ มี\u2060ใครเจอจริงไหม",
  // Someone tries a rough thing, so it closes with what they did, not with what they said on Monday.
  way: "build",
  planets: [1, 3, 5],
};

/** How many planets one loop may use. */
export const PLANETS_A_LOOP = { min: 1, max: 3 } as const;

/**
 * Every student leads a loop once (Big, 27 Dec). The captain picks the question and talks to the real person,
 * with a teammate there. From this many people on, two may share a loop.
 */
export const SHARE_FROM = 4;

/** What a captain does, and who comes along. */
export const CAPTAIN = {
  does: "กัปตันเลือกคำถาม และเป็นคนคุยกับคนจริง",
  /** Who picks the captain. DRAFT */
  who: "ทีมตกลงกันเอง ให้คนที่ยังไม่เคยนำได้ก่อน",
  with: {
    work: "เพื่อนในทีมไปด้วยอย่างน้อย 1 คน",
    post: "ให้เพื่อนอ่านโพสต์ก่อน แล้วช่วยกันอ่านคำตอบ",
    near: "ชวนเพื่อนไปด้วย ถ้าเป็นคนในบ้านตัวเอง คุยคนเดียวได้",
  } satisfies Record<Circle, string>,
} as const;

export type Planet = {
  /** 1 to 7. The same number as its body in the sky (lib/shift-high/bodies.ts). */
  n: number;
  /** Short enough to sit under the planet on a phone. */
  name: string;
  question: string;
  /** The first small thing to do here, with one person. */
  first: string;
  /** What to do when the team comes back, so a second visit goes further than the first. */
  deeper: string;
  /** How a team can tell it knows this well. A place to get to over many loops, never a gate. */
  know: readonly [string, string];
  honest?: string;
} & Pick<Stop, "lessons" | "how">;

/** \u2060 keeps a phone from breaking a word in two. */
export const PLANETS: readonly Planet[] = [
  {
    n: 1,
    name: "ใครเจอปัญหา",
    question: "ใครเจอปัญหานี้หนักสุด",
    first: "ถาม 1 คนว่า “ครั้งล่าสุดที่เจอเรื่องนี้คือเมื่อไหร่”",
    deeper: "ไปถามคนอีกกลุ่มที่ยังไม่เคยถาม",
    know: ["คุยกับคนที่เจอเรื่องนี้จริงครบ 5 คน", "เขียนได้ในประโยคเดียวว่าใครเจอปัญหาอะไรหนักสุด โดยไม่มีวิธีแก้ปนอยู่"],
    lessons: [{ id: "mom-test", label: "ถามยังไงไม่ให้คนตอบเอาใจเรา", name: "Mom Test" }],
  },
  {
    n: 2,
    name: "ตอนนี้แก้ยังไง",
    question: "ตอนนี้เขาแก้ยัง\u2060ไง ไปต่อหรือเปลี่ยน",
    first: "ขอให้เขาทำให้ดูว่าตอนนี้แก้ยังไง แล้วจับเวลา",
    deeper: "เทียบ 2 คนที่แก้ไม่เหมือนกัน ใครเสียแรงกว่า",
    know: ["บอกได้ว่าตอนนี้เขาแก้ยังไงอยู่ และเสียเวลา เงิน หรือแรงไปเท่าไหร่", "ทีมเลือกแล้วว่าจะไปต่อ ทำให้เล็กลง หรือเลิกทำเรื่องนี้ พร้อมเหตุผล"],
  },
  {
    n: 3,
    name: "เราช่วยอะไร",
    question: "ของเราช่วยอะไรเขา",
    first: "วาดหน้าจอแรกลงกระดาษ แล้วเอาไปให้เขาดู",
    deeper: "ตัดให้เหลืออย่างเดียวที่เขาขาดไม่ได้",
    know: ["บอกได้ในประโยคเดียวว่าช่วยใคร ทำอะไร แล้วเขาได้อะไร", "เอาภาพร่างให้คนที่เจอปัญหานี้ดู 1 คน แล้วจดว่าเขาว่ายังไง"],
  },
  {
    n: 4,
    name: "ใช้ได้จริงไหม",
    question: "เปิดใช้ได้จริงไหม",
    first: "ทำงานหลักอย่างเดียวให้จบ แล้วส่งลิงก์ให้ 1 คนเปิดเอง",
    deeper: "ให้คนที่ไม่เคยเห็นเลยลองใช้จนจบ โดยเราไม่ช่วย",
    know: ["มีลิงก์ที่คนอื่นเปิดเองได้ โดยทีมไม่ต้องช่วย", "คนนอกทีมที่เพิ่งเคยเห็น ใช้งานหลักได้จนจบ และได้ผลตรงกับของจริง"],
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
      { id: "install-seedstack", label: "ติดตั้ง SeedStack" },
      { id: "make-it-yours", label: "บอก AI ให้แก้ยังไง และลิงก์ที่แชร์ได้" },
    ],
  },
  {
    n: 5,
    name: "คนจริงลอง",
    question: "คนจริงใช้แล้วเป็นยัง\u2060ไง",
    first: "ให้ 1 คนลอง นั่งดูเงียบๆ แล้วจดตรงที่เขาหยุด",
    deeper: "ให้เขาใช้ตอนที่ต้องใช้จริง ไม่ใช่แค่ลองให้เราดู",
    know: ["นั่งดูคนจริงลองใช้ครบ 5 คน โดยไม่บอกใบ้", "แก้ไปแล้วอย่างน้อย 1 อย่าง จากสิ่งที่เห็น"],
  },
  {
    n: 6,
    name: "กลับมาใช้ไหม",
    question: "มีใครกลับมาใช้เองไหม",
    first: "กลับไปหาคนที่เคยลอง ถามว่าใช้อีกไหม เพราะอะไร",
    deeper: "ดูว่าใครกลับมาเองโดยที่เราไม่ได้ตาม",
    know: ["ครบ 1 สัปดาห์แล้ว กลับไปถามครบทั้ง 5 คน", "บอกได้ว่าทำไมเขาถึงกลับมา หรือไม่กลับมา"],
    honest: "ไม่มีใครกลับมาก็ไม่เป็นไร ถ้าเล่าตามจริงว่าเพราะอะไร",
  },
  {
    n: 7,
    name: "เล่าให้ฟัง",
    question: "เล่าให้ฟังใน 3 นาที",
    first: "เล่าให้คนที่ไม่รู้จักโปร\u2060เจ\u2060กต์ฟัง แล้วให้เขาเล่ากลับ",
    deeper: "เปิดบันทึก แล้วเล่ารอบที่เราเดาผิดมากที่สุด",
    know: ["เปิดของจริงให้ดูสดๆ แล้วปิดด้วยคำขอ 1 อย่าง ว่าขออะไร จากใคร", "เล่าเรื่องที่ทีมเคยคิดผิดด้วย 1 เรื่อง"],
  },
];

export const planetOf = (n: number): Planet => PLANETS[n - 1];

/** Who a team goes to. Real people first: the inner circle is the last choice, not the only one (Big, 27 Dec). */
export const CIRCLES = [
  { value: "work", label: "คนที่เจอเรื่องนี้ในงานจริง", like: "เจ้าของร้าน พนักงาน คนดูแล", role: "เช่น เจ้าของร้านกาแฟหน้าโรงเรียน" },
  { value: "post", label: "โพสต์ถามในกลุ่ม", like: "Facebook ที่คนเจอเรื่องนี้อยู่กัน", role: "เช่น กลุ่มคนปลูกต้นไม้บนระเบียง" },
  { value: "near", label: "คนใกล้ตัว", like: "ที่โรงเรียน ที่บ้าน หรือคนที่บ้านรู้จัก", role: "เช่น เพื่อนต่างห้อง หรือ ครูที่ดูแลเรื่องนี้" },
] as const;
export type Circle = (typeof CIRCLES)[number]["value"];
export const circleOf = (circle: Circle | undefined) => CIRCLES.find((item) => item.value === circle);

/** The first sentence, ready to say or post, so nobody has to think of it. */
export const OPENERS: Record<Circle, { label: string; line: string }> = {
  work: { label: "ไม่รู้จะเริ่มยังไง พูดแบบนี้ได้เลย", line: "พวกเราเป็นนักเรียน กำลังทำโปรเจกต์เรื่องนี้ ขอเวลา 10 นาทีได้ไหม ไม่สะดวกก็ไม่เป็นไร หยุดตอนไหนก็ได้" },
  post: { label: "โพสต์แบบนี้ได้เลย", line: "พวกเรากำลังทำโปรเจกต์เรื่อง ... ใครเคยเจอบ้าง ครั้งล่าสุดเป็นยังไง เล่าในคอมเมนต์ได้เลย" },
  near: { label: "ไม่รู้จะเริ่มยังไง พูดแบบนี้ได้เลย", line: "ขอเวลา 10 นาทีได้ไหม ไม่สะดวกก็ไม่เป็นไร หยุดตอนไหนก็ได้" },
};

/** The guess is about the person the team chose, and is written before it meets them. DRAFT */
export function guessWords(way: FindOut, circle: Circle, role: string): { ask: string; under: string } {
  const end = circle === "post" ? "จะตอบว่าอะไร" : { ask: "จะเล่าว่าอะไร", watch: "จะทำยัง\u2060ไง", build: "จะทำยัง\u2060ไงกับของเรา" }[way];
  const when = circle === "post" ? "เขียนไว้ก่อนโพสต์ พอมีคนตอบ" : "เขียนไว้ก่อนไปเจอ กลับมา";
  return { ask: `คิดว่า${role}${end}`, under: `${when}จะได้เห็นว่าอะไรไม่เหมือนที่คิด` };
}

/** A team still waiting for someone to answer has no day yet, and may fly all the same. */
export const NO_DAY = "ยังไม่ได้นัด";

/** Before a first meeting with someone at work, the team's mentor says yes. */
export const OK_COPY = {
  waiting: "บอกพี่แล้ว รอพี่ตอบว่าไปได้",
  given: "พี่บอกว่าไปได้แล้ว",
  /** On the mentor's page. */
  ask: "จะไปเจอคนใหม่",
  check: "มีคนอื่นอยู่ด้วยไหม ในเวลาทำการไหม ไปกี่คน ที่บ้านรู้หรือยัง",
  /** Many carers work inside someone else's home. */
  home: "ถ้าเขาทำงานในบ้านคนอื่น ให้คุยทางวิดีโอคอลกลุ่ม หรือเจอที่ศูนย์ดูแล",
  yes: "ไปได้ พี่รู้แล้ว",
} as const;

/** For a team that met real people before it came to us: it writes what they showed it, and skips our loop 1. */
export const BEFORE = { link: "คุยกับคนจริงมาแล้ว", title: "ก่อนเริ่มบิน" } as const;

/**
 * The cheapest way to find out. A loop never has to build anything. Confirmed by Big, 27 Dec; the Thai is a DRAFT.
 */
export const WAYS = [
  { value: "ask", label: "ถามเขา" },
  { value: "watch", label: "ไปดูเขาทำ" },
  { value: "build", label: "ทำของเล็กๆ ให้เขาลอง" },
] as const;
export type FindOut = (typeof WAYS)[number]["value"];
export const wayLabel = (way: FindOut | undefined): string => WAYS.find((item) => item.value === way)?.label ?? "";

/**
 * What the team came back with. Only the result of what it chose to do closes a loop: an older story, praise or
 * nobody met keep it open. A thing that broke, or that they did not use, is a result.
 */
export const RESULTS: Record<FindOut, string> = {
  ask: "เขาเล่าเรื่องที่เกิดกับเขาจริง",
  watch: "เราเห็นเขาทำ",
  build: "เขาได้ลอง เราเห็นว่าเขาทำอะไร",
};
export type Proof = "result" | "old" | "praise" | "nobody";
export const NO_RESULTS: readonly { value: Exclude<Proof, "result">; label: string }[] = [
  { value: "old", label: "มีแต่เรื่องที่เคยคุยไว้ก่อนหน้านี้" },
  { value: "praise", label: "เขาบอกว่าดี น่าใช้ หรือกดไลก์" },
  { value: "nobody", label: "ยังไม่ได้เจอใคร หรือยังไม่มีใครตอบ" },
];
/** The button that closes a loop. */
export const DONE: Record<Circle, string> = { work: "ไปเจอมาแล้ว", post: "มีคนตอบแล้ว", near: "ไปเจอมาแล้ว" };
export const RESULT_UNDER = "ของพัง หรือเขาไม่ใช้ ก็ปิดรอบได้";

/** Why a loop stays open, and the next small thing. */
export const NOT_YET: Record<Exclude<Proof, "result">, string> = {
  old: "เรื่องเก่ายังปิดรอบไม่ได้ ต้องเป็นผลของสิ่งที่ทีมเลือกทำในรอบนี้",
  praise: "คำชมยังปิดรอบไม่ได้ เขาทำอะไรให้เห็นบ้างว่าชอบ",
  nobody: "ไม่เป็นไร รอบนี้ยังเปิดอยู่ นัดวันใหม่ หรือหาคนอื่นที่เจอเรื่องนี้",
};

/**
 * Four questions to think with. No order, no gate, and "we don't know yet" is an answer. The Thai is that of the
 * class guide for Sat 9 Jan. Confirmed by Big, 27 Dec; the Thai is a DRAFT.
 */
export const PROMPTS: readonly { ask: string; more?: string; careful: string }[] = [
  { ask: "เรื่องนี้เกิดกับเขาจริงไหม", more: "ครั้งล่าสุดเมื่อไหร่ แล้วเขาเสียอะไรไป", careful: "นานๆ เกิดที ไม่ได้แปลว่าไม่สำคัญ" },
  { ask: "เขาทำยังไงกับมัน", more: "ถ้าไม่ได้ทำอะไร อะไรขวางอยู่", careful: "เขาอาจไม่เดือดร้อน หรืออาจอาย หรือไม่รู้ว่ามีทางช่วย" },
  { ask: "ตอนที่เขามีโอกาสใช้ของเราจริงๆ เกิดอะไรขึ้น", careful: "ถ้ายังไม่มีโอกาสได้ใช้ แปลว่ายังไม่รู้ ไม่ใช่ว่าของไม่ดี" },
  { ask: "พอเจอเรื่องนี้อีก เขากลับมาใช้เองไหม", careful: "ถ้ายังไม่เจออีก แปลว่ายังไม่รู้" },
];
export const PROMPTS_COPY = {
  title: "4 คำถามไว้ช่วยคิด",
  hint: "ไม่ใช่ข้อสอบ ตอบว่ายังไม่รู้ก็ได้",
  /** How a team picks its next loop. */
  choose: "ข้อไหนที่เรายังเดาอยู่ และถ้าเดาผิดแล้วพังทั้งโปรเจกต์",
  why: "เพราะอะไร",
} as const;

/** The three lines of the log, the same everywhere. What they did is what they told, when the team only asked. */
export const LOG_LINES = { guess: "เราเดาว่า", did: { ask: "เขาเล่า", watch: "เขาทำ", build: "เขาทำ" }, think: "เราเลยคิดว่า" } as const;

export const HOLE = {
  name: "หลุมดำ",
  /** Getting stuck is part of it. */
  normal: "ทุกทีมเคยติด ไม่ได้แปลว่าแพ้",
  /** The way out: the smallest loop there is. */
  out: "ถาม 1 คน 1 คำถาม ก่อนคาบหน้า",
  coming: "พี่เห็นแล้ว จะเข้าไปหาในห้องของทีม",
} as const;

/** What a mentor asks, whatever planet the team is on. Never whether it passed. */
export const MENTOR_ASKS: readonly string[] = ["คนจริงทำอะไรให้ทีมเห็น", "แล้วทีมอยากทำอะไรต่อ เพราะอะไร"];
