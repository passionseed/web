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

/** Nothing drawn yet, as after a deploy. */
function freshShare(fetchMock: jest.Mock) {
  global.fetch = fetchMock;
  let share!: typeof import("..").filmShareResponse;
  jest.isolateModules(() => {
    share = jest.requireActual<typeof import("..")>("..").filmShareResponse;
  });
  return share;
}

describe("the film share image", () => {
  afterEach(() => jest.restoreAllMocks());

  it("lays the photos in the frames", async () => {
    const red = await sharp({ create: { width: 540, height: 360, channels: 3, background: "#f00" } }).png().toBuffer();
    const image = await layFilm(await base(), [red, red, red]);
    expect(await sharp(image).metadata()).toMatchObject(FILM_SHARE_SIZE);
    for (const [r, g] of [await pixel(image, 100, 254), await pixel(image, 600, 232), await pixel(image, 1150, 208)]) {
      expect(r).toBeGreaterThan(230);
      expect(g).toBeLessThan(30);
    }
  });

  it("sends the headline alone, uncached, when the photos cannot be reached", async () => {
    jest.spyOn(console, "warn").mockImplementation(() => {});
    const filmShareResponse = freshShare(jest.fn().mockRejectedValue(new Error("ECONNRESET")));
    for (const kind of ["home", "about", "shift"] as const) {
      const res = await filmShareResponse(kind);
      expect(res.headers.get("Cache-Control")).toBe("no-store");
      expect(await sharp(Buffer.from(await res.arrayBuffer())).metadata()).toMatchObject(FILM_SHARE_SIZE);
    }
  });

  it("draws once for requests that arrive together, and again after an hour", async () => {
    const red = await sharp({ create: { width: 540, height: 360, channels: 3, background: "#f00" } }).png().toBuffer();
    const cdn = jest.fn().mockImplementation(async () => new Response(new Uint8Array(red)));
    const share = freshShare(cdn);
    const [a] = await Promise.all([share("home"), share("home")]);
    expect(a.headers.get("Cache-Control")).toBe("public, max-age=3600");
    expect(cdn).toHaveBeenCalledTimes(3);
    const now = Date.now();
    jest.spyOn(Date, "now").mockReturnValue(now + 61 * 60_000);
    await share("home");
    expect(cdn).toHaveBeenCalledTimes(6);
  });

  it("does not ask a broken CDN again on every request", async () => {
    jest.spyOn(console, "warn").mockImplementation(() => {});
    const cdn = jest.fn().mockRejectedValue(new Error("ECONNRESET"));
    const share = freshShare(cdn);
    await share("home");
    await share("home");
    expect(cdn).toHaveBeenCalledTimes(3);
  });

  it("can be fetched by LINE and Facebook without signing in", () => {
    expect(isPublicRoute("/opengraph-image")).toBe(true);
    expect(isPublicRoute("/about/opengraph-image")).toBe(true);
    expect(isPublicRoute("/shift/opengraph-image")).toBe(true);
  });
});
