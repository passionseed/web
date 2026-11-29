import { blockThresholds, bucketCells, passFrames, seedFromKey } from "@/components/hackathon/poster/elemental/pixel-dissolve";
import * as scrub from "../scrub-dissolve";

describe("shared pixel dissolve", () => {
  it("is what the scroll chapters re-export, so their pattern is unchanged", () => {
    expect(scrub.seedFromKey).toBe(seedFromKey);
    expect(scrub.blockThresholds).toBe(blockThresholds);
  });

  it("buckets every cell from its seeded threshold", () => {
    const buckets = bucketCells(200, "earth", 3);
    const thresholds = blockThresholds(200, seedFromKey("earth"));
    expect(buckets).toHaveLength(200);
    buckets.forEach((b, i) => expect(b).toBe(Math.floor(thresholds[i] * 3)));
    expect(new Set(buckets)).toEqual(new Set([0, 1, 2]));
  });

  it("is stable per key and different between keys", () => {
    expect(bucketCells(120, "water", 3)).toEqual(bucketCells(120, "water", 3));
    expect(bucketCells(120, "water", 3)).not.toEqual(bucketCells(120, "fire", 3));
  });

  it("keeps buckets in range, even for one bucket or none", () => {
    expect(bucketCells(50, "air", 1).every((b) => b === 0)).toBe(true);
    expect(bucketCells(50, "air", 0).every((b) => b === 0)).toBe(true);
    expect(Math.max(...bucketCells(500, "air", 4))).toBe(3);
    expect(bucketCells(0, "air", 3)).toEqual([]);
  });

  it("never covers more than 30% of a heading in one frame of the pass", () => {
    for (const count of [7, 64, 999, 2400]) {
      const frames = passFrames(count, "steps");
      expect(frames).toHaveLength(4);
      for (const cells of frames) {
        expect(cells.length).toBeLessThanOrEqual(Math.floor(count * 0.3));
        expect(new Set(cells).size).toBe(cells.length);
        cells.forEach((i) => expect(i).toBeLessThan(count));
      }
    }
  });

  it("slides the pass through the pattern, so frames differ but overlap", () => {
    const [f0, f1, , f3] = passFrames(1000, "elements");
    expect(f0).not.toEqual(f1);
    expect(f0.filter((i) => f1.includes(i)).length).toBeGreaterThan(0);
    expect(f0.filter((i) => f3.includes(i)).length).toBeGreaterThan(0);
    expect(passFrames(1000, "elements")).toEqual(passFrames(1000, "elements"));
  });
});
