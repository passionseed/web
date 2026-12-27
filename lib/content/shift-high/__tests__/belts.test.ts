import { BELTS, beltByN, STATIONS } from "../index";

describe("SHIFT High asteroid belts", () => {
  it("has one belt between each two zones, in order", () => {
    const zones = [...new Set(STATIONS.map((st) => st.planet))].sort();
    expect(BELTS.map((b) => b.n)).toEqual(zones.slice(0, -1));
    for (const belt of BELTS) {
      expect(belt.from).toBe(belt.n);
      expect(belt.to).toBe(belt.n + 1);
      expect(beltByN(belt.n)).toBe(belt);
    }
    expect(beltByN(4)).toBeUndefined();
  });

  it("gives every belt a question, a why and a gate, short enough to read on a phone", () => {
    for (const belt of BELTS) {
      expect(belt.question.endsWith("หรือยัง")).toBe(true);
      expect(belt.question.length).toBeLessThanOrEqual(40);
      for (const text of [belt.why, belt.gate]) {
        expect(text.trim()).toBe(text);
        expect(text.length).toBeGreaterThan(20);
        expect(text.length).toBeLessThanOrEqual(80);
      }
    }
  });

  it("names the real belt each one stands for", () => {
    expect(BELTS.map((b) => b.placeEn)).toEqual(["Asteroid belt", "Centaurs", "Kuiper belt"]);
    for (const belt of BELTS) expect(belt.place.length).toBeGreaterThan(5);
  });

  it("uses no em dashes", () => {
    for (const belt of BELTS) expect(`${belt.question}${belt.why}${belt.gate}`).not.toMatch(/[—–]/);
  });
});
