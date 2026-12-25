import { readWorld } from "../store";
import { createWorld } from "../seed";

describe("reading a saved town", () => {
  it("takes back exactly what was saved", () => {
    const world = createWorld();
    expect(readWorld(JSON.stringify(world))).toEqual(world);
  });

  it("starts fresh for anything broken, cut short or from another version", () => {
    const world = createWorld();
    const { projects: _projects, ...missing } = world;
    for (const raw of [null, "", "{", "null", "[]", JSON.stringify({ ...world, version: 0 }), JSON.stringify(missing)]) {
      expect(readWorld(raw)).toBeNull();
    }
  });
});
