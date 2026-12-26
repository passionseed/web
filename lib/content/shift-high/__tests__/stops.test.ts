import { getLesson } from "@/lib/elemental/web/lessons";
import { SKILLS, STATIONS } from "../index";
import { ASK_AT, CHECKER, SAFETY_GLANCE, SAFETY_GROUPS, SAFETY_TOP } from "../safety";
import { BONUS_STATIONS, GO_MAX, HABIT_STATION, PARTNER_STEPS, STEP_MAX, STOPS, STOPS_COPY, VISIT_WAYS } from "../stops";

const strings = (value: unknown): string[] => {
  if (typeof value === "string") return [value];
  return value && typeof value === "object" ? Object.values(value).flatMap(strings) : [];
};

describe("the 7-stop map", () => {
  it("has 7 stops numbered in order, with 14 checks", () => {
    expect(STOPS.map((s) => s.n)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(STOPS.flatMap((s) => s.checks)).toHaveLength(14);
  });

  // Big, 26 Dec 2026: "They're not gonna read that." Vowels and tone marks above and below take no width.
  it("says each stop in one short line and three short steps", () => {
    const width = (text: string) => text.replace(/\p{Mn}/gu, "").length;
    for (const { go, steps } of STOPS) {
      expect(width(go)).toBeLessThanOrEqual(GO_MAX);
      expect(steps).toHaveLength(3);
      for (const step of steps) expect(width(step)).toBeLessThanOrEqual(STEP_MAX);
    }
    expect(SAFETY_GLANCE).toHaveLength(SAFETY_TOP.length);
  });

  it("lets a team start with someone who knows the people, never with a stranger, and still reach three of them", () => {
    const [direct, door] = STOPS[0].ways!;
    expect(direct).toMatchObject({ steps: STOPS[0].steps, say: STOPS[0].say });
    for (const step of door.steps) expect(step.replace(/\p{Mn}/gu, "").length).toBeLessThanOrEqual(STEP_MAX);
    expect(door.steps[2]).toContain("3 คน");
    expect(door.mind).toContain("ที่บ้านหรือโรงเรียนรู้จัก");
  });

  it("gives every old station a place, and every skill with it", () => {
    const placed = new Set([...STOPS.flatMap((s) => s.from), ...BONUS_STATIONS, HABIT_STATION]);
    expect([...placed].sort((a, b) => a - b)).toEqual(STATIONS.map((s) => s.n));
    for (const skill of SKILLS) expect(skill.stations.some((n) => placed.has(n))).toBe(true);
  });

  it("uses no em or en dashes", () => {
    for (const text of strings([STOPS, STOPS_COPY])) expect(text).not.toMatch(/[\u2013\u2014]/);
  });

  it("shows the safety rules wherever a team meets someone, and never sends anyone to a stranger", () => {
    for (const stop of STOPS.slice(0, 6)) expect(stop.care).toBeDefined();
    expect(strings([STOPS, STOPS_COPY, PARTNER_STEPS, VISIT_WAYS]).join(" ")).not.toMatch(/คนที่ไม่รู้จัก|คนแปลกหน้า/);
  });

  it("keeps the safety rules short: four in view, then groups of at most four", () => {
    expect(SAFETY_TOP).toHaveLength(4);
    for (const { lines } of SAFETY_GROUPS) expect(lines.length).toBeLessThanOrEqual(4);
    const all = strings([SAFETY_TOP, SAFETY_GROUPS]).join(" ");
    for (const rule of ["ตรวจก่อน", "ไม่ไปคนเดียว", "ออกมาได้เลย", "ถึงแล้วบอก", "บอกที่บ้าน", "จดคำพูด", "ไม่เซ็น", "ชื่อจริง"]) expect(all).toContain(rule);
  });

  it("keeps every visit locked until staff have checked the place, and says where to ask", () => {
    expect(SAFETY_TOP[0]).toMatch(/ตรวจก่อน ถึงจะไปที่ไหนได้/);
    for (const text of [SAFETY_TOP[0], STOPS_COPY.partner.locked.text]) expect(text).toContain(ASK_AT);
    expect(STOPS_COPY.partner.locked.title).toContain(CHECKER);
    expect(STOPS[1].checks[0]).toContain("ทีมงานตรวจที่นั้นแล้ว");
  });

  it("has a way to watch for a team spread over the country, always with an adult", () => {
    expect(VISIT_WAYS).toHaveLength(3);
    expect(VISIT_WAYS[1]).toMatch(/ผู้ปกครองหรือครู/);
    expect(VISIT_WAYS[2]).toContain(CHECKER);
  });

  it("asks for one day first and never for real records", () => {
    expect(STOPS[4].say).toContain("1 วัน");
    expect(STOPS[4].say).toContain("วิธีเดิมคู่ไปด้วย");
    expect(STOPS[4].say).not.toContain("5 วัน");
    expect(STOPS[3].say).toContain("สมมติ");
  });

  it("never says pilot, and calls a place a partner only from stop 3 on", () => {
    expect(strings([STOPS, STOPS_COPY, PARTNER_STEPS]).join(" ")).not.toMatch(/pilot|ไพล็อต/i);
    for (const stop of STOPS) expect(stop.say).not.toContain("พาร์ตเนอร์");
    expect(PARTNER_STEPS.find((step) => step.label === "พาร์ตเนอร์")?.stop).toBe(3);
  });

  it("links only to lessons we really have", () => {
    for (const lesson of STOPS.flatMap((s) => s.lessons ?? [])) expect(getLesson(lesson.id)).toBeDefined();
  });
});
