import type { World } from "../../types";
import { newsSince } from "../news";
import { reduce } from "../reduce";
import { createWorld } from "../seed";
import { stageOf } from "../select";
import { turnOf } from "../waiting";

function nextDay(world: World): World {
  const { world: next, outcome } = reduce(world, "mind", "passDay", {});
  expect(outcome.ok).toBe(true);
  return next;
}

describe("the rest of the town", () => {
  it("lives on for two months without anyone touching it", () => {
    let world = createWorld();
    const decided = new Set<string>();
    for (let day = 0; day < 60; day += 1) {
      world = nextDay(world);
      for (const project of world.projects) for (const decision of project.decisions) decided.add(`${project.id}-${decision.choice}`);
      // There is always something for the team you play.
      expect(world.problems.some((problem) => problem.state === "open" && !problem.needs.length)).toBe(true);
    }
    expect(world.projects.length).toBeGreaterThan(6);
    expect(decided.size).toBeGreaterThan(6);
    expect(new Set(world.projects.map((project) => stageOf(world, project))).size).toBeGreaterThan(1);
    // Small enough to keep in a phone's browser.
    expect(JSON.stringify(world).length).toBeLessThan(900_000);
  });

  it("goes the same way every time", () => {
    const run = () => { let world = createWorld(); for (let day = 0; day < 12; day += 1) world = nextDay(world); return world; };
    expect(run()).toEqual(run());
  });

  it("never plays your turn: ทีมเรือส้ม, ป้านวล and น้าเพ็ญ do nothing by themselves", () => {
    const start = createWorld();
    let world = start;
    for (let day = 0; day < 30; day += 1) world = nextDay(world);
    const count = (town: World) => town.projects.filter((project) => project.teamId === "t-orange").length;
    expect(count(world)).toBe(count(start));
    expect(world.problems.filter((problem) => ["nuan", "pen"].includes(problem.ownerId)).length).toBe(start.problems.filter((problem) => ["nuan", "pen"].includes(problem.ownerId)).length);
    expect(turnOf(world)?.personId).toBe("nuan");
  });
});

describe("the town's news", () => {
  it("tells who did what for whom, one line a place, and leaves your own team out", () => {
    let world = createWorld();
    const lines: string[] = [];
    for (let day = 0; day < 14; day += 1) {
      const before = world.now;
      world = nextDay(world);
      const news = newsSince(world, before);
      expect(news.length).toBeLessThanOrEqual(3);
      expect(new Set(news.map((item) => item.placeId)).size).toBe(news.length);
      lines.push(...news.map((item) => item.line));
    }
    expect(lines.length).toBeGreaterThan(10);
    expect(lines.every((line) => line && !line.includes("undefined") && !line.includes("เรือส้ม"))).toBe(true);
  });
});
