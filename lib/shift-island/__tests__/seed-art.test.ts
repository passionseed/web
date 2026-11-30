import { PALETTE } from "@/bot/assets/island/sprites";

import { buildAtlasData, litKeysOf } from "../live/atlas";
import { webSprites } from "../live/atmosphere";
import { TICK_MS } from "../live/clock";
import {
  SEED_EYES,
  SEED_INK,
  SEED_LIT_KEYS,
  SEED_LOOP_TICKS,
  SEED_MAP_ART,
  SEED_PORTRAIT,
  SEED_PORTRAIT_SIZE,
  SEED_TICK_MS,
  blinkPortrait,
  seedMapSprite,
  seedPortraitAt,
  seedPortraitName,
  seedSprites,
  type SeedMood,
} from "../seed-art";

const KEYS = new Set([...Object.keys(PALETTE), "."]);
const INKS = new Set([...Object.keys(SEED_INK), "."]);

/** Every row w wide, h rows, only the given keys; the problems found, so a failure names them all at once. */
function checkArt(name: string, rows: readonly string[], w: number, h: number, keys: ReadonlySet<string>) {
  const problems: string[] = [];
  if (rows.length !== h) problems.push(`${name}: ${rows.length} rows`);
  rows.forEach((row, y) => {
    if (row.length !== w) problems.push(`${name} row ${y}: ${row.length} wide`);
    for (const ch of row) if (!keys.has(ch)) problems.push(`${name} row ${y}: ${ch}`);
  });
  expect(problems).toEqual([]);
}

/** The 4-connected groups of drawn pixels: one means no stray pixel floats off the figure. */
function islands(rows: readonly string[]): number {
  const seen = rows.map((row) => [...row].map(() => false));
  let count = 0;
  for (let y = 0; y < rows.length; y++) {
    for (let x = 0; x < rows[y].length; x++) {
      if (rows[y][x] === "." || seen[y][x]) continue;
      count++;
      const stack: [number, number][] = [[x, y]];
      seen[y][x] = true;
      while (stack.length) {
        const [cx, cy] = stack.pop()!;
        for (const [nx, ny] of [
          [cx + 1, cy],
          [cx - 1, cy],
          [cx, cy + 1],
          [cx, cy - 1],
        ]) {
          if (rows[ny]?.[nx] && rows[ny][nx] !== "." && !seen[ny][nx]) {
            seen[ny][nx] = true;
            stack.push([nx, ny]);
          }
        }
      }
    }
  }
  return count;
}

/** The outline's job: no fill pixel touches the transparent outside (or the grid's edge) without "o" between. */
function sealed(rows: readonly string[]): boolean {
  for (let y = 0; y < rows.length; y++) {
    for (let x = 0; x < rows[y].length; x++) {
      const ch = rows[y][x];
      if (ch === "." || ch === "o") continue;
      for (const [nx, ny] of [
        [x + 1, y],
        [x - 1, y],
        [x, y + 1],
        [x, y - 1],
      ]) {
        const n = rows[ny]?.[nx];
        if (n === undefined || n === ".") return false;
      }
    }
  }
  return true;
}

describe("the portrait", () => {
  const frames = Object.entries(SEED_PORTRAIT);

  it("has idle, happy and thinking frames, all 32 x 32 in its own inks", () => {
    expect(Object.keys(SEED_PORTRAIT).sort()).toEqual(["happy_0", "happy_1", "idle_0", "idle_1", "idle_2", "thinking_0"]);
    for (const [name, rows] of frames) checkArt(name, rows, SEED_PORTRAIT_SIZE, SEED_PORTRAIT_SIZE, INKS);
  });

  it("uses hard colours only: real hex inks, the walnut outline and the island coral", () => {
    for (const hex of Object.values(SEED_INK)) expect(hex).toMatch(/^#[0-9A-F]{6}$/);
    expect(SEED_INK.o).toBe("#2B1A10");
    expect(SEED_INK.r).toBe(PALETTE.r.toUpperCase());
  });

  it("is one figure, outlined all round, with no stray pixels", () => {
    for (const [name, rows] of frames) {
      expect(`${name}:${islands(rows)}`).toBe(`${name}:1`);
      expect(`${name}:${sealed(rows)}`).toBe(`${name}:true`);
    }
  });

  it("keeps the face still while the flame flickers: idle frames differ only above the seed", () => {
    const top = 12;
    for (const name of ["idle_1", "idle_2"]) {
      expect(SEED_PORTRAIT[name].slice(top)).toEqual(SEED_PORTRAIT.idle_0.slice(top));
      expect(SEED_PORTRAIT[name]).not.toEqual(SEED_PORTRAIT.idle_0);
    }
  });

  it("has googly eyes: a white disc with a dark pupil in each, ringed in walnut", () => {
    for (const [name, rows] of frames) {
      for (const [cx, cy] of SEED_EYES) {
        let white = 0;
        let pupil = 0;
        for (let dy = -2; dy <= 2; dy++) {
          for (let dx = -2; dx <= 2; dx++) {
            if (Math.abs(dx) === 2 && Math.abs(dy) === 2) continue;
            const ch = rows[cy + dy][cx + dx];
            if (ch === "w") white++;
            else if (ch === "k") pupil++;
          }
        }
        expect([name, cx, white, pupil]).toEqual([name, cx, 17, 4]);
        expect(rows[cy][cx - 3]).toBe("o");
        expect(rows[cy][cx + 3]).toBe("o");
      }
    }
  });

  it("shuts both eyes for a blink and leaves everything else alone", () => {
    const shut = blinkPortrait(SEED_PORTRAIT.idle_0);
    checkArt("blink", shut, SEED_PORTRAIT_SIZE, SEED_PORTRAIT_SIZE, INKS);
    for (const [cx, cy] of SEED_EYES) {
      expect(shut[cy].slice(cx - 2, cx + 3)).toBe("wwwww");
      expect(shut[cy - 1].slice(cx - 2, cx + 3)).toBe("kkkkk");
      expect(shut[cy + 1].slice(cx - 2, cx + 3)).toBe("kkkkk");
    }
    let changed = 0;
    shut.forEach((row, y) => [...row].forEach((ch, x) => ch !== SEED_PORTRAIT.idle_0[y][x] && changed++));
    expect(changed).toBeGreaterThan(0);
    expect(changed).toBeLessThanOrEqual(2 * 21);
  });

  it("smiles only when happy", () => {
    const mouth = (rows: readonly string[]) => rows.join("").includes("r");
    expect(mouth(SEED_PORTRAIT.happy_0)).toBe(true);
    expect(mouth(SEED_PORTRAIT.happy_1)).toBe(true);
    expect(mouth(SEED_PORTRAIT.idle_0)).toBe(false);
  });
});

describe("the map sprite", () => {
  const sprites = Object.entries(SEED_MAP_ART);

  it("is the size of a person on the map, in the island palette, every frame the same box", () => {
    expect(Object.keys(SEED_MAP_ART).sort()).toEqual(["seed_host_0", "seed_host_1", "seed_host_2", "seed_host_blink", "seed_host_happy"]);
    for (const [name, rows] of sprites) checkArt(name, rows, 13, 14, KEYS);
  });

  it("has the map people's outline treatment: one figure sealed in o", () => {
    for (const [name, rows] of sprites) {
      expect(`${name}:${islands(rows)}`).toBe(`${name}:1`);
      expect(`${name}:${sealed(rows)}`).toBe(`${name}:true`);
    }
  });

  it("keeps its eyes in the seed's dark and shuts them for the blink", () => {
    const eyes = (rows: readonly string[]) => rows.slice(9, 11).map((row) => row.slice(3, 10));
    expect(eyes(SEED_MAP_ART.seed_host_0)).toEqual(["fffofff", "ffooffo"]);
    expect(eyes(SEED_MAP_ART.seed_host_blink)).toEqual(["ooooooo", "fffofff"]);
    expect(SEED_MAP_ART.seed_host_1.slice(5)).toEqual(SEED_MAP_ART.seed_host_0.slice(5));
  });

  it("joins the web's atlas without shadowing any sprite, its flame lit at night", () => {
    const web = webSprites();
    for (const [name, rows] of Object.entries(seedSprites())) expect(web[name]).toEqual(rows);
    const atlas = buildAtlasData("night", web);
    for (const name of Object.keys(SEED_MAP_ART)) {
      expect(atlas.rects.get(name)).toMatchObject({ w: 13, h: 14 });
      expect(atlas.flipped.has(name)).toBe(true);
      expect(litKeysOf(name)).toBe(SEED_LIT_KEYS);
    }
    for (const ch of SEED_LIT_KEYS) expect(PALETTE[ch]).toBeDefined();
  });
});

describe("the loop", () => {
  const moods: SeedMood[] = ["idle", "happy", "thinking"];

  it("runs on the island's tick", () => {
    expect(SEED_TICK_MS).toBe(TICK_MS);
  });

  it("starts every mood on its still frame", () => {
    expect(seedPortraitName("idle", 0)).toBe("idle_0");
    expect(seedPortraitName("happy", 0)).toBe("happy_0");
    expect(seedPortraitName("thinking", 0)).toBe("thinking_0");
    expect(seedMapSprite("idle", 0)).toBe("seed_host_0");
  });

  it("flickers through all three idle frames and blinks once a loop, never when happy", () => {
    const names = (mood: SeedMood) => Array.from({ length: SEED_LOOP_TICKS }, (_, t) => seedPortraitName(mood, t));
    const idle = names("idle");
    expect(new Set(idle.filter((n) => !n.endsWith("_blink")))).toEqual(new Set(["idle_0", "idle_1", "idle_2"]));
    expect(idle.filter((n) => n.endsWith("_blink"))).toHaveLength(1);
    expect(names("thinking").filter((n) => n.endsWith("_blink"))).toHaveLength(1);
    expect(names("happy").some((n) => n.endsWith("_blink"))).toBe(false);
    expect(seedPortraitName("idle", SEED_LOOP_TICKS + 5)).toBe(seedPortraitName("idle", 5));
    expect(seedPortraitName("idle", -1)).toBe(seedPortraitName("idle", SEED_LOOP_TICKS - 1));
  });

  it("returns real frames of the same size at every tick", () => {
    for (const mood of moods) {
      for (let t = 0; t < SEED_LOOP_TICKS; t++) checkArt(`${mood}@${t}`, seedPortraitAt(mood, t), SEED_PORTRAIT_SIZE, SEED_PORTRAIT_SIZE, INKS);
    }
    for (let t = 0; t < SEED_LOOP_TICKS; t++) expect(SEED_MAP_ART[seedMapSprite("idle", t)]).toBeDefined();
    expect(seedMapSprite("happy", 7)).toBe("seed_host_happy");
  });
});
