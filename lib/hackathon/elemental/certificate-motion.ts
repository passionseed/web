/**
 * The certificate in motion: the layer depths the page's tilt uses
 * (components/hackathon/elemental/certificate/TiltCertificate.tsx), and one
 * frame of the IG story's loop drawn from the same layer sprite, for the
 * MP4 and GIF the student makes on their phone (…/certificate/motion.ts).
 * Pure: no DOM, so it draws the same in a test on the server.
 */
import { CERT_LAYER_COUNT } from "./certificate";

/**
 * How far each layer of the sprite (renderCertificateLayers and
 * renderCertificateStoryLayers in lib/og/elemental-certificate.ts) moves, as
 * a percentage of the card per unit of tilt, top to bottom: the photo, the
 * print on the paper, then the loose pieces far, mid and near.
 */
export const CERT_TILT_LAYERS = [
  // The photo sits back: it moves against the tilt, a touch larger so its edges never show.
  { shift: -1.4, scale: 1.04 },
  // The print is the card itself.
  { shift: 0, scale: 1 },
  // The pieces float off it, the nearer the further.
  { shift: 1, scale: 1 },
  { shift: 2.1, scale: 1 },
  { shift: 3.4, scale: 1 },
] as const satisfies readonly unknown[] & { length: typeof CERT_LAYER_COUNT };

/** The soft light that follows the tilt, at its centre. */
export const CERT_SHEEN_ALPHA = 0.16;

/** The IG story loop: one slow sway, the same at its end as at its start. */
export const STORY_MOTION = {
  seconds: 4,
  /** The MP4, full size (1080 x 1920). */
  fps: 30,
  /** The GIF is smaller and slower, so chats take it. */
  gifFps: 12,
  gifWidth: 540,
  gifHeight: 960,
} as const;

export type Tilt = { x: number; y: number };

/**
 * Where the story leans at `t` (0 to 1 through the loop): a slow ellipse,
 * wider than the page's idle sway so the depth reads in a small Story.
 */
export function storySwayAt(t: number): Tilt {
  const a = t * Math.PI * 2;
  return { x: Math.sin(a) * 0.85, y: -Math.cos(a) * 0.6 };
}

/** What drawStoryFrame needs from a 2D context; the browser's and @napi-rs/canvas's both fit. */
export type FrameContext<I> = {
  fillStyle: unknown;
  globalCompositeOperation: string;
  imageSmoothingQuality?: string;
  fillRect(x: number, y: number, w: number, h: number): void;
  drawImage(image: I, sx: number, sy: number, sw: number, sh: number, dx: number, dy: number, dw: number, dh: number): void;
  createRadialGradient(x0: number, y0: number, r0: number, x1: number, y1: number, r1: number): { addColorStop(offset: number, color: string): void };
};

/**
 * One frame: the sprite's layers stacked on the paper, each moved by its
 * depth, and the sheen on top. `sprite` is the whole layer sprite (its
 * height is CERT_LAYER_COUNT cards); it is drawn into a `w` x `h` frame.
 */
export function drawStoryFrame<I extends { width: number; height: number }>(
  ctx: FrameContext<I>,
  sprite: I,
  w: number,
  h: number,
  tilt: Tilt,
  paper: string,
  opts: { wholePixels?: boolean; stillLayers?: readonly number[]; sheen?: boolean } = {},
): void {
  const snap = (v: number) => (opts.wholePixels ? Math.round(v) : v);
  const sw = sprite.width;
  const sh = sprite.height / CERT_LAYER_COUNT;
  ctx.globalCompositeOperation = "source-over";
  ctx.imageSmoothingQuality = "high";
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, w, h);
  CERT_TILT_LAYERS.forEach((l, i) => {
    const dw = w * l.scale;
    const dh = h * l.scale;
    const shift = opts.stillLayers?.includes(i) ? 0 : l.shift;
    const dx = snap((w - dw) / 2 + (tilt.x * shift * w) / 100);
    const dy = snap((h - dh) / 2 + (tilt.y * shift * h) / 100);
    ctx.drawImage(sprite, 0, i * sh, sw, sh, dx, dy, dw, dh);
  });
  if (opts.sheen === false) return;
  const cx = w * (0.5 + tilt.x * 0.45);
  const cy = h * (0.5 + tilt.y * 0.45);
  const sheen = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h) * 0.55);
  sheen.addColorStop(0, `rgba(255,255,255,${CERT_SHEEN_ALPHA})`);
  sheen.addColorStop(1, "rgba(255,255,255,0)");
  ctx.globalCompositeOperation = "soft-light";
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = "source-over";
}
