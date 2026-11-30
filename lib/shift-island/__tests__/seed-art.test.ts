import { createHash } from "crypto";

import { PALETTE } from "@/bot/assets/island/sprites";

import { buildAtlasData, litKeysOf } from "../live/atlas";
import { webSprites } from "../live/atmosphere";
import { TICK_MS } from "../live/clock";
import {
  HOST_GRID,
  HOST_GRIDS,
  HOST_IDLE_LOOP,
  HOST_PALETTE,
  SEED_LIT_KEYS,
  SEED_MAP_ART,
  SEED_TICK_MS,
  hostIdleFrameAt,
  seedFrame,
  seedHeldFrame,
  seedMapSprite,
  seedSprites,
} from "../seed-art";

/**
 * sha256 of every P'Seed row, the palette and the idle loop, in order. The
 * expected value was computed from PR #343's own files
 * (components/radar/guide/story/pixel-art.ts and story-logic.ts on
 * feat/radar-careers), not from this copy.
 */
const PSEED_SHA256 = "ea415faffe02406976e99e40c15ac35c0125f40fa2cefb8d923bc265ec65dd95";

function pseedChecksum(): string {
  const text = [
    ...Object.entries(HOST_GRIDS).map(([name, rows]) => `${name}\n${rows.join("\n")}`),
    ...Object.entries(HOST_PALETTE).map(([key, hex]) => `${key}=${hex}`),
    ...HOST_IDLE_LOOP.map((step) => `${step.frame}:${step.ms}`),
  ].join("\n");
  return createHash("sha256").update(text).digest("hex");
}

const KEYS = new Set([...Object.keys(PALETTE), "."]);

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

/** The cells where two same-sized frames differ, as "x,y". */
function diff(a: readonly string[], b: readonly string[]): string[] {
  const cells: string[] = [];
  a.forEach((row, y) => [...row].forEach((ch, x) => ch !== b[y][x] && cells.push(`${x},${y}`)));
  return cells;
}

describe("P'Seed's portrait, copied from Radar (#343)", () => {
  it("is 32 x 32, every frame, in the host palette", () => {
    expect(HOST_GRID).toEqual({ w: 32, h: 32 });
    expect(Object.keys(HOST_GRIDS)).toEqual(["idle", "talk", "wink", "cheer", "flick", "blink"]);
    const inks = new Set([...Object.keys(HOST_PALETTE), "."]);
    for (const [name, rows] of Object.entries(HOST_GRIDS)) checkArt(name, rows, HOST_GRID.w, HOST_GRID.h, inks);
  });

  it("has not drifted from #343: the checksum of every row, the palette and the idle loop", () => {
    // A failure here means the copy no longer matches Radar's P'Seed. Copy it
    // again from components/radar/guide/story (or re-export it once #343 is on main).
    expect(pseedChecksum()).toBe(PSEED_SHA256);
  });

  it("idles like Radar: the flame sways between idle and flick, one blink a loop", () => {
    expect(HOST_IDLE_LOOP[0].frame).toBe("idle");
    expect(HOST_IDLE_LOOP.filter((step) => step.frame === "blink")).toHaveLength(1);
    const total = HOST_IDLE_LOOP.reduce((sum, step) => sum + step.ms, 0);
    expect(hostIdleFrameAt(0)).toBe("idle");
    expect(hostIdleFrameAt(HOST_IDLE_LOOP[0].ms)).toBe("flick");
    expect(hostIdleFrameAt(total + 1)).toBe(hostIdleFrameAt(1));
  });

  it("maps the island's moods to Radar's frames: happy cheers, thinking winks, idle talks or rests", () => {
    expect(seedHeldFrame("idle")).toBeNull();
    expect(seedFrame("idle", true)).toBe("talk");
    expect(seedFrame("idle", false)).toBe("idle");
    expect(seedFrame("happy", true)).toBe("cheer");
    expect(seedFrame("thinking", true)).toBe("wink");
  });
});

describe("the map sprite", () => {
  const sprites = Object.entries(SEED_MAP_ART);

  it("is the size of a person on the map, in the island palette only, every frame the same box", () => {
    expect(Object.keys(SEED_MAP_ART).sort()).toEqual(["seed_host_0", "seed_host_1", "seed_host_blink", "seed_host_happy"]);
    for (const [name, rows] of sprites) checkArt(name, rows, 13, 14, KEYS);
  });

  it("has the map people's outline treatment: one figure sealed in o", () => {
    for (const [name, rows] of sprites) {
      expect(`${name}:${islands(rows)}`).toBe(`${name}:1`);
      expect(`${name}:${sealed(rows)}`).toBe(`${name}:true`);
    }
  });

  it("moves only what the portrait moves: the flick only the flame's tips, the blink only the eyes", () => {
    const idle = SEED_MAP_ART.seed_host_0;
    expect(diff(SEED_MAP_ART.seed_host_1, idle).every((cell) => Number(cell.split(",")[1]) <= 3)).toBe(true);
    expect(diff(SEED_MAP_ART.seed_host_1, idle).length).toBeGreaterThan(0);
    const blink = diff(SEED_MAP_ART.seed_host_blink, idle);
    expect(blink.length).toBeGreaterThan(0);
    expect(blink.every((cell) => ["3,7", "4,7", "8,8", "9,8"].includes(cell))).toBe(true);
    expect(SEED_MAP_ART.seed_host_happy.join("")).toContain("rrr");
    expect(idle.slice(6, 11).join("")).not.toContain("rrr");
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

  it("runs Radar's idle loop on the island's tick, and holds the cheer when happy", () => {
    expect(SEED_TICK_MS).toBe(TICK_MS);
    expect(seedMapSprite("idle", 0)).toBe("seed_host_0");
    const loopTicks = Math.ceil(HOST_IDLE_LOOP.reduce((sum, step) => sum + step.ms, 0) / SEED_TICK_MS);
    const names = Array.from({ length: loopTicks }, (_, t) => seedMapSprite("idle", t));
    expect(new Set(names)).toEqual(new Set(["seed_host_0", "seed_host_1", "seed_host_blink"]));
    expect(seedMapSprite("thinking", 3)).toBe(seedMapSprite("idle", 3));
    expect(seedMapSprite("happy", 7)).toBe("seed_host_happy");
  });
});
