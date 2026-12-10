import { meshPixels } from "../highMesh";

describe("meshPixels", () => {
  const width = 24;
  const height = 40;
  const data = meshPixels(width, height);
  const at = (x: number, y: number) => Array.from(data.slice((y * width + x) * 4, (y * width + x) * 4 + 4));

  it("fills every pixel, fully opaque", () => {
    expect(data).toHaveLength(width * height * 4);
    for (let k = 3; k < data.length; k += 4) expect(data[k]).toBe(255);
  });

  it("is the same picture every time: the form page holds it still", () => {
    expect(Array.from(meshPixels(width, height))).toEqual(Array.from(data));
  });

  it("runs from dark green at the top to amber at the bottom", () => {
    const [topR, topG] = at(8, 2);
    const [bottomR, bottomG, bottomB] = at(8, height - 2);
    expect(topR + topG).toBeLessThan(160);
    expect(bottomR).toBeGreaterThan(150);
    expect(bottomR).toBeGreaterThan(bottomG);
    expect(bottomG).toBeGreaterThan(bottomB);
  });

  it("dithers: neighbours inside one colour patch differ in brightness", () => {
    const row = Array.from({ length: 8 }, (_, x) => at(x + 8, height - 2)[0]);
    expect(new Set(row).size).toBeGreaterThan(1);
  });

  it("survives a 1 x 1 canvas", () => {
    expect(meshPixels(1, 1)).toHaveLength(4);
  });
});
