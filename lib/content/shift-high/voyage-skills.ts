/**
 * The skills a team practises on its voyage, and every word of the stops a flight makes to show them (PS-365).
 * 9 of the 20 on the live skills page (./skills.ts), which stays as it is until the real version. Agreed by Big and
 * Angpao, 27 and 28 Dec 2026: levels and a count of real people met, no points, and only a mentor gives a level.
 *
 * What to do at each level is on the planet itself (`first`, `deeper`), so it is written once. Lines marked DRAFT are
 * new Thai that Big has not rewritten yet.
 */
import { planetOf } from "./voyage";

export type SkillId = "find-people" | "white-space" | "test-before-build" | "ai-build" | "user-test" | "go-back" | "pitch-story" | "assumptions" | "help-a-team";
/** 1: done on a first visit. 2: done when coming back, which asks for more. */
export type SkillLevel = 1 | 2;
export type Skill = {
  id: SkillId;
  name: string;
  /** Null: practised in every loop, whatever its planets. */
  planet: number | null;
  /** What the team can do afterwards. */
  goal: string;
  /** What to do for each level. */
  tasks: readonly [string, string];
};

/** `know`: which of the planet's two signs of knowing it well says it in the fewest words. */
const onPlanet = (planet: number, id: SkillId, name: string, know: 0 | 1): Skill => {
  const { first, deeper, know: signs } = planetOf(planet);
  return { id, name, planet, goal: signs[know], tasks: [first, deeper] };
};

export const SKILLS: readonly Skill[] = [
  onPlanet(1, "find-people", "หาคนที่ใช่มาคุย", 1),
  onPlanet(2, "white-space", "หาช่องว่าง", 0),
  onPlanet(3, "test-before-build", "ทดสอบก่อนสร้าง", 0),
  onPlanet(4, "ai-build", "สร้างด้วย AI", 0),
  onPlanet(5, "user-test", "ให้คนจริงลองใช้", 1),
  // DRAFT name
  onPlanet(6, "go-back", "กลับไปหาคนเดิม", 1),
  onPlanet(7, "pitch-story", "เล่าเรื่องให้จำได้", 1),
  // DRAFT, all but the name
  {
    id: "assumptions",
    name: "จับสมมติฐาน",
    planet: null,
    goal: "รู้ว่ารอบหน้าต้องหาคำตอบเรื่องอะไร",
    tasks: ["เขียนไว้ก่อนไปเจอ ว่าเราเดาว่าเขาจะทำอะไร", "เลือกเองว่าเดาข้อไหนผิดแล้วพังหมด แล้วไปหาคำตอบข้อนั้นก่อน"],
  },
  // DRAFT
  {
    id: "help-a-team",
    name: "ช่วยทีมอื่น",
    planet: null,
    goal: "ทีมอื่นได้คำถามที่เอาไปใช้ต่อได้",
    tasks: ["ถามทีมอื่น 1 คำถาม ที่ทำให้เขาเห็นว่ายังไม่รู้อะไร", "ทีมนั้นเอาคำถามเราไปหาคำตอบจริง แล้วกลับมาเล่า"],
  },
];

export const skillOf = (id: SkillId): Skill => SKILLS.find((skill) => skill.id === id)!;
export const skillAt = (planet: number): Skill => SKILLS.find((skill) => skill.planet === planet)!;
export const EVERY_LOOP: readonly Skill[] = SKILLS.filter(({ planet }) => planet === null);
/** What a mentor can give a level for after a loop: the skills of its planets, then those of every loop. */
export const skillsOf = (planets: readonly number[]): readonly Skill[] => [...planets.map(skillAt), ...EVERY_LOOP];

/** The words at a stop. DRAFT */
export const STOP_COPY = {
  skill: "ทักษะ",
  goal: "เป้าหมาย",
  first: "ลองทำ",
  deeper: "รอบนี้ลองให้ยากขึ้น",
  /** Before who it was: "ครั้งที่แล้ว ครูห้องสมุด". */
  last: "ครั้งที่แล้ว",
  level: (who: string, level: SkillLevel, mentor: string) => `${who} ได้เลเวล ${level} · ${mentor} เห็นว่า`,
  think: "ตอนนี้คิดว่า",
  went: "ไปหา",
  people: (now: number, all: number) => `รอบนี้ ${now} คน รวมทั้งหมด ${all} ครั้ง`,
  reply: "พี่ตอบว่า",
  noReply: "ยังไม่มีพี่ตอบ",
  /** Opens the whole story over the flight, and leads back to the stop. */
  more: "อ่านเพิ่ม",
  close: "กลับไปที่ยาน",
  levels: ["เลเวล 1", "เลเวล 2"],
  know: "รู้เรื่องนี้ดีเมื่อ",
  asks: "พี่จะถามว่า",
  /** The full sentences under the picture, folded. */
  inWords: "อ่านแบบเต็ม",
  lessons: "บทเรียนสั้นๆ",
  go: "บินต่อ",
  /** Ends in the next loop's question. */
  next: "เรายังไม่รู้อะไรอีก",
} as const;

/** How many people, never who. DRAFT */
export const PEOPLE_COPY = {
  ask: { met: "ได้เจอกี่คน", post: "มีคนตอบกี่คน" },
  under: "ใส่แค่จำนวน ไม่ต้องใส่ชื่อ เจอคนเดิมก็นับ",
  more: "มากกว่านี้ ใส่จำนวน",
  gap: "เลือกจำนวนก่อน",
  row: "เจอคนจริง",
} as const;

/** A mentor's side of a level, in everyday words. DRAFT */
export const LEVEL_COPY = {
  title: "มีน้องคนไหนทำได้แล้วไหม",
  hint: "ข้ามได้ เลือกได้หลายคน",
  skill: "ทำเรื่องไหนได้",
  level: "ทำได้แค่ไหน",
  saw: "พี่เห็นน้องทำอะไร",
  like: "เช่น นั่งดูเงียบๆ จนจบ ไม่บอกใบ้",
  sent: "ส่งให้ทีมแล้ว",
  gap: { skill: "เลือกว่าทำเรื่องไหนได้", level: "เลือกว่าทำได้แค่ไหน", saw: "เขียนสั้นๆ ว่าเห็นน้องทำอะไร" },
} as const;
