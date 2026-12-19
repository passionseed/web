import { LEVEL_RULE, MAP_INTRO, SAMPLE_SHIP, SHIP_RULE, SIGN_IN_TO_SEE_SHIP } from "../index";

describe("SHIFT High map intro", () => {
  it("teaches in three steps: the stages, the map, then each team's own path", () => {
    expect(MAP_INTRO.steps.map((step) => step.art)).toEqual(["zones", "route", "mentor"]);
    expect(MAP_INTRO.done).toBe("ดูแผนที่");
  });

  it("uses no em dashes", () => {
    const all = [JSON.stringify(MAP_INTRO), LEVEL_RULE, SAMPLE_SHIP, SIGN_IN_TO_SEE_SHIP, SHIP_RULE.before, SHIP_RULE.em];
    for (const text of all) expect(text).not.toMatch(/—/);
  });
});
