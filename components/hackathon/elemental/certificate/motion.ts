"use client";

/**
 * The IG story in motion, made on the student's phone from the same layer
 * sprite the page tilts: an MP4 for Instagram Stories (which plays video but
 * shows a GIF as a still) and a small GIF for chats. Both loop: the frame at
 * the end is the frame at the start. The encoders load only when asked.
 */
import { EL } from "@/components/hackathon/poster/elemental/brand";
import { drawStoryFrame, storySwayAt, STORY_MOTION as M, type FrameContext } from "@/lib/hackathon/elemental/certificate-motion";

/** The full story, as in renderCertificateStory. */
const STORY = { width: 1080, height: 1920 };

/**
 * The GIF keeps its photo still (layer 0) and drops the sheen, and moves the
 * pieces by whole pixels: then only the pieces change between frames and the
 * GIF stays near 2 MB instead of 7.
 */
const GIF_LOOK = { wholePixels: true, stillLayers: [0], sheen: false } as const;

export type Progress = (done: number) => void;

/** The layer sprite as a bitmap the canvas can draw. */
export async function loadSprite(url: string): Promise<ImageBitmap> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`sprite ${res.status}`);
  return createImageBitmap(await res.blob());
}

function canvas(w: number, h: number): { el: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const el = document.createElement("canvas");
  el.width = w;
  el.height = h;
  const ctx = el.getContext("2d", { willReadFrequently: false });
  if (!ctx) throw new Error("no 2d canvas");
  return { el, ctx };
}

const frameCtx = (ctx: CanvasRenderingContext2D) => ctx as unknown as FrameContext<ImageBitmap>;
/** Lets the page paint between frames, so the progress moves and the phone stays responsive. */
const breathe = () => new Promise<void>((r) => setTimeout(r, 0));

/** Whether this browser can encode the H.264 MP4 that Instagram takes. */
export async function canMakeMp4(): Promise<boolean> {
  if (typeof window === "undefined" || typeof window.VideoEncoder === "undefined") return false;
  try {
    const { canEncodeVideo } = await import("mediabunny");
    return await canEncodeVideo("avc", { width: STORY.width, height: STORY.height });
  } catch {
    return false;
  }
}

/** The story as a looping MP4, full size, with the photo, the pieces and the sheen all moving. */
export async function makeStoryMp4(sprite: ImageBitmap, onProgress: Progress): Promise<Blob> {
  const { Output, Mp4OutputFormat, BufferTarget, CanvasSource, QUALITY_HIGH } = await import("mediabunny");
  const { el, ctx } = canvas(STORY.width, STORY.height);
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: "in-memory" }), target: new BufferTarget() });
  const source = new CanvasSource(el, { codec: "avc", bitrate: QUALITY_HIGH, keyFrameInterval: 1 });
  output.addVideoTrack(source, { frameRate: M.fps });
  await output.start();
  const n = M.seconds * M.fps;
  for (let i = 0; i < n; i++) {
    drawStoryFrame(frameCtx(ctx), sprite, STORY.width, STORY.height, storySwayAt(i / n), EL.cream);
    await source.add(i / M.fps, 1 / M.fps);
    onProgress((i + 1) / n);
    if (i % 4 === 3) await breathe();
  }
  source.close();
  await output.finalize();
  const buffer = output.target.buffer;
  if (!buffer) throw new Error("empty video");
  return new Blob([buffer], { type: "video/mp4" });
}

/** The story as a looping GIF for chats: smaller, with one palette for every frame. */
export async function makeStoryGif(sprite: ImageBitmap, onProgress: Progress): Promise<Blob> {
  const { GIFEncoder, applyPalette, quantize } = await import("gifenc");
  const W = M.gifWidth;
  const H = M.gifHeight;
  const { ctx } = canvas(W, H);
  const n = M.seconds * M.gifFps;
  const draw = (t: number) => {
    drawStoryFrame(frameCtx(ctx), sprite, W, H, storySwayAt(t), EL.cream, GIF_LOOK);
    return ctx.getImageData(0, 0, W, H).data;
  };

  // One palette from a few moments of the loop (every 4th pixel), so colours don't flicker between frames.
  const sample: number[] = [];
  for (const t of [0, 0.25, 0.5, 0.75]) {
    const px = draw(t);
    for (let p = 0; p < px.length; p += 16) sample.push(px[p], px[p + 1], px[p + 2], 255);
  }
  // 255 colours: the last index is "same as the frame before", drawn as transparent.
  const palette = quantize(new Uint8Array(sample), 255);
  const same = palette.length;
  const delay = Math.round(1000 / M.gifFps);

  const gif = GIFEncoder();
  let prev: Uint8Array | null = null;
  for (let i = 0; i < n; i++) {
    const index = applyPalette(draw(i / n), palette);
    if (!prev) {
      gif.writeFrame(index, W, H, { palette: [...palette, [0, 0, 0]], delay, repeat: 0 });
    } else {
      const changed = new Uint8Array(index.length);
      for (let p = 0; p < index.length; p++) changed[p] = index[p] === prev[p] ? same : index[p];
      gif.writeFrame(changed, W, H, { delay, transparent: true, transparentIndex: same, dispose: 1 });
    }
    prev = index;
    onProgress((i + 1) / n);
    if (i % 3 === 2) await breathe();
  }
  gif.finish();
  return new Blob([gif.bytes() as Uint8Array<ArrayBuffer>], { type: "image/gif" });
}
