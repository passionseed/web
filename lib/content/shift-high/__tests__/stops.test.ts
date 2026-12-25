import { getLesson } from "@/lib/elemental/web/lessons";
import { SKILLS, STATIONS } from "../index";
import { AT_A_PLACE, CHECKER, WHO_TO_MEET } from "../safety";
import { BONUS_STATIONS, HABIT_STATION, PARTNER_STEPS, partnerSteps, STOPS, STOPS_COPY } from "../stops";

const strings = (value: unknown): string[] => {
  if (typeof value === "string") return [value];
  return value && typeof value === "object" ? Object.values(value).flatMap(strings) : [];
};

describe("the 7-stop map", () => {
  it("has 7 stops numbered in order, with 14 checks", () => {
    expect(STOPS.map((s) => s.n)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(STOPS.flatMap((s) => s.checks)).toHaveLength(14);
  });

  it("gives every old station a place, and every skill with it", () => {
    const placed = new Set([...STOPS.flatMap((s) => s.from), ...BONUS_STATIONS, HABIT_STATION]);
    expect([...placed].sort((a, b) => a - b)).toEqual(STATIONS.map((s) => s.n));
    for (const skill of SKILLS) expect(skill.stations.some((n) => placed.has(n))).toBe(true);
  });

  it("uses no em or en dashes", () => {
    for (const text of strings([STOPS, STOPS_COPY])) expect(text).not.toMatch(/[\u2013\u2014]/);
  });

  it("shows the one safety rule wherever a team meets someone, and never sends anyone to a stranger", () => {
    for (const stop of STOPS.slice(0, 6)) expect(stop.care).toEqual([...WHO_TO_MEET, ...AT_A_PLACE]);
    expect(strings([STOPS, STOPS_COPY, PARTNER_STEPS]).join(" ")).not.toMatch(/คนที่ไม่รู้จัก|คนแปลกหน้า/);
  });

  it("keeps visits locked until a named adult has checked the place", () => {
    expect(AT_A_PLACE[0]).toContain(CHECKER);
    expect(STOPS_COPY.partner.locked.title).toContain(CHECKER);
    expect(STOPS[1].checks[0]).toContain("พี่ตรวจที่นั้นแล้ว");
  });

  it("never says pilot, and calls a place a partner only from stop 3 on", () => {
    expect(strings([STOPS, STOPS_COPY, PARTNER_STEPS]).join(" ")).not.toMatch(/pilot|ไพล็อต/i);
    for (const stop of STOPS) expect(stop.say).not.toContain("พาร์ตเนอร์");
    expect(PARTNER_STEPS.find((step) => step.label === "พาร์ตเนอร์")?.stop).toBe(3);
  });

  it("counts the steps to a partner, and holds nothing against a team without one", () => {
    expect([1, 2, 3, 4, 5, 6, 7].map((stop) => partnerSteps(stop, true))).toEqual([0, 1, 2, 3, 3, 4, 5]);
    expect(partnerSteps(7, false)).toBe(2);
  });

  it("links only to lessons we really have", () => {
    for (const lesson of STOPS.flatMap((s) => s.lessons ?? [])) expect(getLesson(lesson.id)).toBeDefined();
  });
});
