/** Points and directions in space, for the voyage's flight. Plain numbers. */
export type Vec = { x: number; y: number; z: number };

export const add = (a: Vec, b: Vec, k = 1): Vec => ({ x: a.x + b.x * k, y: a.y + b.y * k, z: a.z + b.z * k });
export const less = (a: Vec, b: Vec): Vec => add(a, b, -1);
export const times = (a: Vec, k: number): Vec => ({ x: a.x * k, y: a.y * k, z: a.z * k });
export const dot = (a: Vec, b: Vec): number => a.x * b.x + a.y * b.y + a.z * b.z;
export const size = (a: Vec): number => Math.hypot(a.x, a.y, a.z);
export const unit = (a: Vec): Vec => times(a, 1 / (size(a) || 1));
export const cross = (a: Vec, b: Vec): Vec => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });
export const mix = (a: Vec, b: Vec, k: number): Vec => add(a, less(b, a), k);
/** What is left of `a` across the direction `along`. */
export const across = (a: Vec, along: Vec): Vec => add(a, along, -dot(a, along));
/** The angle between two directions, in radians. */
export const apart = (a: Vec, b: Vec): number => Math.atan2(size(cross(a, b)), dot(a, b));
/** From one direction to another, the same angle for the same `k`. */
export function turn(a: Vec, b: Vec, k: number): Vec {
  const all = apart(a, b);
  if (all < 0.001 || all > Math.PI - 0.001) return unit(mix(a, b, k));
  return unit(add(times(a, Math.sin((1 - k) * all)), b, Math.sin(k * all)));
}
/** From 0 to 1, slow at both ends. */
export const ease = (t: number): number => {
  const k = Math.min(1, Math.max(0, t));
  return k * k * k * (k * (k * 6 - 15) + 10);
};
