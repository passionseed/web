import { BRAND_ROCKET, isSeed, MAX_SEED, rocketColors, rollSeed, seedFromId } from "../rocket";

describe("team rocket", () => {
  it("draws the brand rocket for seed 0 and bad seeds", () => {
    expect(rocketColors(0)).toBe(BRAND_ROCKET);
    expect(rocketColors(-3)).toBe(BRAND_ROCKET);
    expect(rocketColors(1.5)).toBe(BRAND_ROCKET);
  });

  it("gives the same colours for the same seed, and variety across seeds", () => {
    expect(rocketColors(12345)).toEqual(rocketColors(12345));
    const looks = new Set(Array.from({ length: 50 }, (_, i) => JSON.stringify(rocketColors(i + 1))));
    expect(looks.size).toBeGreaterThan(30);
  });

  it("starts each team from its id, inside the database's range", () => {
    const seed = seedFromId("0f8fad5b-d9cb-469f-a165-70867728950e");
    expect(isSeed(seed)).toBe(true);
    expect(seedFromId("0f8fad5b-d9cb-469f-a165-70867728950e")).toBe(seed);
  });

  it("never rolls the same seed twice in a row", () => {
    const answers = [0.5, 0.5, 0.9];
    let i = 0;
    const random = () => answers[i++];
    const current = Math.floor(0.5 * MAX_SEED) + 1;
    expect(rollSeed(current, random)).toBe(Math.floor(0.9 * MAX_SEED) + 1);
  });
});
