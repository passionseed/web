/**
 * @jest-environment node
 */
import { createCanvas } from "@napi-rs/canvas";

import { CERT_LAYER_COUNT, certificateMotionFilename } from "@/lib/hackathon/elemental/certificate";
import { CERT_TILT_LAYERS, drawStoryFrame, storySwayAt, type FrameContext } from "@/lib/hackathon/elemental/certificate-motion";

const W = 60;
const H = 100;

/** A sprite like the server's: one card per layer, stacked. The photo is a gradient so any move shows. */
function sprite() {
  const c = createCanvas(W, H * CERT_LAYER_COUNT);
  const ctx = c.getContext("2d");
  const photo = ctx.createLinearGradient(0, 0, W, H);
  photo.addColorStop(0, "#205080");
  photo.addColorStop(1, "#c08030");
  ctx.fillStyle = photo;
  ctx.fillRect(0, 0, W, H / 2);
  // The far, mid and near pieces: one small square each, on a clear ground.
  ["#ff0000", "#00ff00", "#0000ff"].forEach((colour, k) => {
    ctx.fillStyle = colour;
    ctx.fillRect(10 + k * 15, H * (2 + k) + 70, 6, 6);
  });
  return c;
}

function frame(t: number, opts?: Parameters<typeof drawStoryFrame>[6]) {
  const c = createCanvas(W, H);
  const ctx = c.getContext("2d");
  drawStoryFrame(ctx as unknown as FrameContext<ReturnType<typeof sprite>>, sprite(), W, H, storySwayAt(t), "#f3efe6", opts);
  return ctx.getImageData(0, 0, W, H).data;
}

const same = (a: Uint8ClampedArray, b: Uint8ClampedArray, rows: [number, number]) => {
  for (let y = rows[0]; y < rows[1]; y++) for (let x = 0; x < W * 4; x++) if (a[y * W * 4 + x] !== b[y * W * 4 + x]) return false;
  return true;
};

describe("the moving IG story", () => {
  it("has one depth per layer of the sprite", () => {
    expect(CERT_TILT_LAYERS).toHaveLength(CERT_LAYER_COUNT);
  });

  it("loops: the sway ends where it starts", () => {
    const a = storySwayAt(0);
    const b = storySwayAt(1);
    expect(b.x).toBeCloseTo(a.x, 10);
    expect(b.y).toBeCloseTo(a.y, 10);
    expect(Math.abs(storySwayAt(0.25).x)).toBeGreaterThan(0.5);
  });

  it("moves the photo and the pieces through the loop", () => {
    expect(same(frame(0), frame(0.25), [0, H])).toBe(false);
  });

  it("keeps the photo still in the GIF look, so only the pieces change between frames", () => {
    const look = { wholePixels: true, stillLayers: [0], sheen: false } as const;
    const a = frame(0, look);
    const b = frame(0.25, look);
    // The photo band holds; the pieces near the bottom move.
    expect(same(a, b, [0, H / 2 - 2])).toBe(true);
    expect(same(a, b, [60, H])).toBe(false);
  });

  it("names the files for Instagram and for chats", () => {
    expect(certificateMotionFilename("mp4")).toBe("elemental-certificate-story.mp4");
    expect(certificateMotionFilename("gif", "en")).toBe("elemental-certificate-story-en.gif");
  });
});
