import type { CSSProperties } from "react";

/**
 * Where the rocket canvas lands in the two rooms of the launch, as fractions
 * of the pinned 100svh stage: the centre (cx, cy) and the scale of the screen.
 * The parent scales a full-stage canvas wrapper by `scale` around its centre,
 * so the screen is `scale * 100%` wide and tall, centred at (cx, cy), and keeps
 * the viewport's aspect ratio. MissionControl and DemoDayStage frame exactly
 * this rect, so change a value here and both the canvas and the rooms follow.
 */
export type ScreenRect = { cx: number; cy: number; scale: number };
export type SceneRect = { wide: ScreenRect; narrow: ScreenRect };

/** Same breakpoint as Tailwind's `lg`. */
export const WIDE_QUERY = "(min-width: 1024px)";

/** Shot 5, "Prepare for launch": the main wall screen of mission control. */
export const MISSION_SCREEN: SceneRect = {
  wide: { cx: 0.5, cy: 0.35, scale: 0.52 },
  narrow: { cx: 0.5, cy: 0.27, scale: 0.46 },
};

/** Shot 6, "Demo Day": the big screen on the stage. */
export const STAGE_SCREEN: SceneRect = {
  wide: { cx: 0.5, cy: 0.34, scale: 0.5 },
  narrow: { cx: 0.5, cy: 0.29, scale: 0.48 },
};

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/**
 * The canvas wrapper's transform at `t` (0 = full stage, 1 = inside the
 * screen rect). Translate percentages are of the wrapper, which is the full
 * stage, so `transform-origin` must stay at the centre (the default).
 */
export function screenTransform(rect: ScreenRect, t = 1): string {
  const k = Math.min(1, Math.max(0, t));
  const x = lerp(0, (rect.cx - 0.5) * 100, k);
  const y = lerp(0, (rect.cy - 0.5) * 100, k);
  const s = lerp(1, rect.scale, k);
  return `translate(${x}%, ${y}%) scale(${s})`;
}

/** The rect's edges in percent of the stage: left, top, width, height. */
export function rectBox(rect: ScreenRect) {
  return {
    left: (rect.cx - rect.scale / 2) * 100,
    top: (rect.cy - rect.scale / 2) * 100,
    width: rect.scale * 100,
    height: rect.scale * 100,
  };
}

/**
 * CSS variables for an element that should sit exactly on the screen rect
 * (pair with RECT_CLASS). Narrow values apply below 1024px, wide ones from it,
 * so it needs no JavaScript to pick a layout.
 */
export function rectVars(scene: SceneRect): CSSProperties {
  const n = rectBox(scene.narrow);
  const w = rectBox(scene.wide);
  return {
    "--rl": `${n.left}%`,
    "--rt": `${n.top}%`,
    "--rw": `${n.width}%`,
    "--rh": `${n.height}%`,
    "--rb": `${n.top + n.height}%`,
    "--rlw": `${w.left}%`,
    "--rtw": `${w.top}%`,
    "--rww": `${w.width}%`,
    "--rhw": `${w.height}%`,
    "--rbw": `${w.top + w.height}%`,
  } as CSSProperties;
}

/** Positions an absolutely placed element on the rect set by rectVars. */
export const RECT_CLASS =
  "absolute left-[var(--rl)] top-[var(--rt)] h-[var(--rh)] w-[var(--rw)] lg:left-[var(--rlw)] lg:top-[var(--rtw)] lg:h-[var(--rhw)] lg:w-[var(--rww)]";

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const ramp = (v: number, a: number, b: number) => clamp01((v - a) / (b - a));

/**
 * The two rooms over story progress p (0..1 each): shot 5 pulls back from the
 * flight into mission control and later pushes back into its wall screen;
 * shot 6 ends on the Demo Day stage.
 */
export const missionAt = (p: number) => Math.min(ramp(p, 0.655, 0.715), 1 - ramp(p, 0.845, 0.875));
export const stageAt = (p: number) => ramp(p, 0.94, 0.985);

/** How large the 3D canvas is drawn on screen at p (1 = full stage), so it can render fewer pixels inside a room. */
export function canvasScaleAt(p: number, wide: boolean): number {
  const s = stageAt(p);
  if (s > 0) return 1 + ((wide ? STAGE_SCREEN.wide : STAGE_SCREEN.narrow).scale - 1) * clamp01(s / 0.6);
  return 1 + ((wide ? MISSION_SCREEN.wide : MISSION_SCREEN.narrow).scale - 1) * clamp01(missionAt(p) / 0.6);
}
