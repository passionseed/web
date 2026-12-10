/**
 * The SHIFT High slides' background: a mesh gradient (a 6 x 4 grid of dark
 * green, lime and amber, smoothly blended and gently warped) whose brightness
 * is quantised with a 4 x 4 Bayer matrix, so the colour steps break into a
 * visible dither. Drawn small and scaled up with image-rendering: pixelated.
 * Ported from the debrief deck's runMesh, held still at its first frame.
 */

type Rgb = readonly [number, number, number];

const MESH: readonly (readonly Rgb[])[] = [
  [[58, 52, 20], [28, 30, 12], [20, 26, 12], [24, 40, 18], [40, 110, 40], [70, 150, 50]],
  [[70, 120, 40], [30, 46, 16], [22, 30, 12], [34, 52, 20], [30, 84, 32], [44, 120, 44]],
  [[196, 214, 70], [90, 110, 34], [40, 56, 18], [60, 70, 20], [28, 70, 30], [24, 60, 28]],
  [[214, 150, 50], [190, 120, 36], [226, 166, 44], [120, 110, 30], [40, 80, 30], [20, 50, 26]],
];
const NX = MESH[0].length - 1;
const NY = MESH.length - 1;
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
/** Brightness steps. Fewer steps, coarser dither. */
const LEVELS = 9;

const smooth = (v: number) => v * v * (3 - 2 * v);
const clamp = (v: number, max: number) => Math.max(0, Math.min(max, v));

/** RGBA bytes for a `width` x `height` picture of the mesh, row by row. */
export function meshPixels(width: number, height: number): Uint8ClampedArray {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let j = 0; j < height; j++) {
    for (let i = 0; i < width; i++) {
      const u = width > 1 ? i / (width - 1) : 0;
      const v = height > 1 ? j / (height - 1) : 0;
      // The warp that keeps the grid from reading as a grid.
      const uu = u + 0.07 * Math.sin(v * 5.2) + 0.04 * Math.sin(v * 11 + u * 3);
      const vv = v + 0.07 * Math.sin(u * 4.6) + 0.04 * Math.sin(u * 9 + v * 4);
      const gx = clamp(uu * NX, NX - 0.001);
      const gy = clamp(vv * NY, NY - 0.001);
      const ix = Math.floor(gx);
      const iy = Math.floor(gy);
      const fx = smooth(gx - ix);
      const fy = smooth(gy - iy);
      const a = MESH[iy][ix];
      const b = MESH[iy][ix + 1];
      const c = MESH[iy + 1][ix];
      const e = MESH[iy + 1][ix + 1];
      const mix = (n: 0 | 1 | 2) => (a[n] * (1 - fx) + b[n] * fx) * (1 - fy) + (c[n] * (1 - fx) + e[n] * fx) * fy;
      const r = mix(0);
      const g = mix(1);
      const bl = mix(2);

      const lum = (0.3 * r + 0.59 * g + 0.11 * bl) / 255;
      const threshold = (BAYER[(j & 3) * 4 + (i & 3)] + 0.5) / 16 - 0.5;
      const quantised = Math.round(clamp(lum + threshold / LEVELS, 1) * LEVELS) / LEVELS;
      const gain = lum > 0 ? 0.55 + (0.45 * quantised) / lum : 1;

      const k = (j * width + i) * 4;
      data[k] = r * gain;
      data[k + 1] = g * gain;
      data[k + 2] = bl * gain;
      data[k + 3] = 255;
    }
  }
  return data;
}
