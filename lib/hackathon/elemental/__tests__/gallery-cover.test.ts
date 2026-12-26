/** @jest-environment node */
import sharp from "sharp";

import { BadCover, readCapped, smallCover } from "../gallery-cover";
import { HANDIN_UPLOADS } from "../handin-uploads";

const MB = 1024 * 1024;

/** Sends 1 MB chunks for ever, with no length header. */
function endless() {
  let sent = 0;
  const stream = new ReadableStream<Uint8Array>({
    pull(controller) {
      sent++;
      controller.enqueue(new Uint8Array(MB));
    },
  });
  return { res: new Response(stream), sent: () => sent };
}

describe("gallery covers", () => {
  it("stops reading a file that passes the limit, even with no length header", async () => {
    const { res, sent } = endless();
    await expect(readCapped(res, 3 * MB)).rejects.toThrow("too large");
    expect(sent()).toBeLessThan(8);
  });

  it("refuses a file that says it is too large before reading it", async () => {
    const res = new Response("x", { headers: { "content-length": String(HANDIN_UPLOADS.cover.maxBytes + 1) } });
    await expect(readCapped(res, HANDIN_UPLOADS.cover.maxBytes)).rejects.toThrow("too large");
  });

  it("shrinks a cover to a tile", async () => {
    const big = await sharp({ create: { width: 2400, height: 1350, channels: 3, background: "#246" } }).png().toBuffer();
    global.fetch = jest.fn().mockResolvedValue(new Response(new Uint8Array(big)));
    expect(await sharp(await smallCover("https://storage/cover.png")).metadata()).toMatchObject({ format: "webp", width: 720, height: 405 });
  });

  it("refuses a small file that unpacks into a huge picture", async () => {
    const bomb = await sharp({ create: { width: 9000, height: 9000, channels: 3, background: "#000" } }).png().toBuffer();
    expect(bomb.length).toBeLessThan(HANDIN_UPLOADS.cover.maxBytes);
    global.fetch = jest.fn().mockResolvedValue(new Response(new Uint8Array(bomb)));
    await expect(smallCover("https://storage/cover.png")).rejects.toThrow(/pixel limit/i);
  });

  it("tells a bad file, which no visitor should get, from storage being out of reach", async () => {
    global.fetch = jest.fn().mockResolvedValue(new Response("not a picture"));
    await expect(smallCover("https://storage/cover.png")).rejects.toBeInstanceOf(BadCover);
    global.fetch = jest.fn().mockRejectedValue(new Error("ECONNRESET"));
    await expect(smallCover("https://storage/cover.png")).rejects.not.toBeInstanceOf(BadCover);
  });
});
