import { createHash } from "crypto";

import {
  HOST_GRID,
  HOST_GRIDS,
  HOST_IDLE_LOOP,
  HOST_PALETTE,
  hostIdleFrameAt,
  seedFrame,
  seedHeldFrame,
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
