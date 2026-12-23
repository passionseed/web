/** @jest-environment node */
import { readFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

import { isPublicRoute } from "@/utils/supabase/public-routes";
import { FILM_SHARE_SIZE, layFilm } from "..";

const base = () => readFile(path.join(process.cwd(), "lib/og/film/home.png"));

async function pixel(image: Buffer, left: number, top: number) {
  const { data } = await sharp(image).extract({ left, top, width: 1, height: 1 }).raw().toBuffer({ resolveWithObject: true });
  return [...data];
}

describe("the film share image", () => {
  it("lays each photo in its frame and leaves one that did not load dark", async () => {
    const red = await sharp({ create: { width: 540, height: 360, channels: 3, background: "#f00" } }).png().toBuffer();
    const image = await layFilm(await base(), [null, red, null]);
    expect(await sharp(image).metadata()).toMatchObject(FILM_SHARE_SIZE);
    const [r, g] = await pixel(image, 600, 232);
    expect(r).toBeGreaterThan(230);
    expect(g).toBeLessThan(30);
    for (const dark of [await pixel(image, 100, 254), await pixel(image, 1150, 208)]) expect(Math.max(...dark)).toBeLessThan(50);
  });

  it("can be fetched by LINE and Facebook without signing in", () => {
    expect(isPublicRoute("/opengraph-image")).toBe(true);
    expect(isPublicRoute("/about/opengraph-image")).toBe(true);
  });
});
