import { mix } from "./pen";

/** The town's light through the day: a colour everything is multiplied by, and how lit the windows are. */
const STOPS: readonly (readonly [hour: number, tint: string, lamps: number])[] = [
  [0, "#6875b4", 1],
  [5, "#767ebc", 1],
  [6.2, "#e0b3b0", 0.6],
  [7.5, "#ffe6cc", 0],
  [10, "#ffffff", 0],
  [15, "#fffaf0", 0],
  [16.7, "#ffe2b4", 0.15],
  [17.8, "#f3b28c", 0.6],
  [18.8, "#a883a8", 1],
  [20, "#737dbd", 1],
  [24, "#6875b4", 1],
];

export interface Light {
  tint: string;
  /** 0 by day, 1 at night. */
  lamps: number;
}

export function lightAt(hour: number): Light {
  const at = Math.max(0, Math.min(24, hour));
  const index = Math.max(1, STOPS.findIndex(([stop]) => stop >= at));
  const [fromHour, fromTint, fromLamps] = STOPS[index - 1];
  const [toHour, toTint, toLamps] = STOPS[index];
  const t = toHour === fromHour ? 0 : (at - fromHour) / (toHour - fromHour);
  return { tint: mix(fromTint, toTint, t), lamps: fromLamps + (toLamps - fromLamps) * t };
}
