/** Drawing on a coarse grid with whole pixels only. */
export type Ctx = CanvasRenderingContext2D;

export function rect(ctx: Ctx, x: number, y: number, w: number, h: number, fill: string): void {
  ctx.fillStyle = fill;
  ctx.fillRect(x | 0, y | 0, w, h);
}

/** Same number for the same spot, every time. */
export function hash(x: number, y: number, seed = 0): number {
  let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 1274126177);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

/** Soft patches: hash() blended over a grid of the given size. */
export function noise(x: number, y: number, size: number, seed = 0): number {
  const gx = Math.floor(x / size);
  const gy = Math.floor(y / size);
  const fx = x / size - gx;
  const fy = y / size - gy;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const top = hash(gx, gy, seed) * (1 - sx) + hash(gx + 1, gy, seed) * sx;
  const bottom = hash(gx, gy + 1, seed) * (1 - sx) + hash(gx + 1, gy + 1, seed) * sx;
  return top * (1 - sy) + bottom * sy;
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
/** Ordered dither: whether this pixel is on at this amount (0 to 1). */
export function dither(x: number, y: number, amount: number): boolean {
  return amount > (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
}

/** A dithered shadow on the ground, thinner toward its edge. */
export function shadow(ctx: Ctx, x: number, y: number, w: number, h: number): void {
  ctx.fillStyle = "rgba(38, 42, 52, 0.38)";
  for (let py = 0; py < h; py += 1) {
    for (let px = 0; px < w; px += 1) {
      const edge = Math.min(px + 1, w - px, h - py + 1) / 5;
      if (dither(x + px, y + py, Math.min(1, edge))) ctx.fillRect(x + px, y + py, 1, 1);
    }
  }
}

export function hexToRgb(hex: string): [number, number, number] {
  return [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16)) as [number, number, number];
}
export function mix(a: string, b: string, t: number): string {
  const from = hexToRgb(a);
  const to = hexToRgb(b);
  return `rgb(${from.map((value, index) => Math.round(value + (to[index] - value) * t)).join(",")})`;
}
