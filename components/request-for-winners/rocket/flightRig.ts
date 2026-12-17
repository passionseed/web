import * as THREE from "three";

/**
 * The launch as a pure function of scroll progress p (0..1), so scrubbing
 * back and forth always lands on the same frame.
 *
 * World: metres, Y up, the mobile launcher deck at y=0, engine exits on the
 * deck before lift-off. The vehicle flies in the X-Y plane (downrange is +X);
 * the camera mostly watches from +Z.
 */

export function key(p: number, at: readonly number[], v: readonly number[]): number {
  if (p <= at[0]) return v[0];
  for (let i = 1; i < at.length; i++) {
    if (p <= at[i]) {
      const t = (p - at[i - 1]) / (at[i] - at[i - 1]);
      return v[i - 1] + (v[i] - v[i - 1]) * t;
    }
  }
  return v[v.length - 1];
}

/** Smooth keyframes: like `key`, eased in and out between stops. */
export function skey(p: number, at: readonly number[], v: readonly number[]): number {
  if (p <= at[0]) return v[0];
  for (let i = 1; i < at.length; i++) {
    if (p <= at[i]) {
      const t = (p - at[i - 1]) / (at[i] - at[i - 1]);
      const e = t * t * (3 - 2 * t);
      return v[i - 1] + (v[i] - v[i - 1]) * e;
    }
  }
  return v[v.length - 1];
}

export const LIFTOFF = 0.2;

/** Pitch from vertical, radians: the gravity turn (Apollo 11 pitched ~85 degrees by orbit insertion). */
export function pitchAt(p: number): number {
  return THREE.MathUtils.degToRad(key(p, [0.2, 0.23, 0.35, 0.56, 0.87, 1], [0, 0, 15, 50, 85, 88]));
}

/** Roll program right after clearing the tower: the stack turns 18 degrees to its flight azimuth. */
export function rollAt(p: number): number {
  return key(p, [0.21, 0.27], [0, 0.31]);
}

/** Speed along the flight path, metres per unit of p. Slow off the pad, then building hard. */
function speedAt(p: number): number {
  if (p <= LIFTOFF) return 0;
  const s = (p - LIFTOFF) / (1 - LIFTOFF);
  return 52000 * Math.pow(s, 1.55);
}

const SAMPLES = 1200;
const table = (() => {
  const pos = new Float64Array((SAMPLES + 1) * 2);
  let x = 0;
  let y = 0;
  for (let i = 1; i <= SAMPLES; i++) {
    const p = i / SAMPLES;
    const dp = 1 / SAMPLES;
    const pm = p - dp / 2;
    const v = speedAt(pm);
    const a = pitchAt(pm);
    x += Math.sin(a) * v * dp;
    y += Math.cos(a) * v * dp;
    pos[i * 2] = x;
    pos[i * 2 + 1] = y;
  }
  return pos;
})();

/** Where the base of the stack is (world X, Y) at p. */
export function flightPos(p: number, out = new THREE.Vector3()): THREE.Vector3 {
  const f = THREE.MathUtils.clamp(p, 0, 1) * SAMPLES;
  const i = Math.floor(f);
  const j = Math.min(i + 1, SAMPLES);
  const t = f - i;
  out.set(
    table[i * 2] + (table[j * 2] - table[i * 2]) * t,
    table[i * 2 + 1] + (table[j * 2 + 1] - table[i * 2 + 1]) * t,
    0,
  );
  return out;
}

/** Velocity (world, per unit p) at p. */
export function flightVel(p: number, out = new THREE.Vector3()): THREE.Vector3 {
  const v = speedAt(p);
  const a = pitchAt(p);
  return out.set(Math.sin(a) * v, Math.cos(a) * v, 0);
}

const _q = new THREE.Quaternion();
const _qr = new THREE.Quaternion();
const _z = new THREE.Vector3(0, 0, 1);
const _y = new THREE.Vector3(0, 1, 0);
const _one = new THREE.Vector3(1, 1, 1);

/** The vehicle's world matrix at p: position on the path, pitch about Z (nose toward +X), then roll about its own axis. */
export function vehicleMatrix(p: number, out = new THREE.Matrix4()): THREE.Matrix4 {
  const pos = flightPos(p);
  _q.setFromAxisAngle(_z, -pitchAt(p));
  _qr.setFromAxisAngle(_y, rollAt(p));
  _q.multiply(_qr);
  return out.compose(pos, _q, _one);
}

/**
 * A stage released at `pSep`: it keeps most of the vehicle's velocity, drifts
 * tailward from the separation impulse, and tumbles about its own centre.
 * Returns its world matrix at p.
 */
export function releasedMatrix(
  p: number,
  pSep: number,
  centreY: number,
  opts: { keep: number; push: number; tumble: number; side?: number },
  out = new THREE.Matrix4(),
): THREE.Matrix4 {
  const dt = Math.max(0, p - pSep);
  const base = vehicleMatrix(pSep, new THREE.Matrix4());
  // Coasting: the vehicle's velocity at release, slightly bled off.
  const vel = flightVel(pSep).multiplyScalar(opts.keep * dt);
  // Tailward (or, for the escape tower, forward) push along the stack's own axis.
  const axis = new THREE.Vector3(0, 1, 0).applyQuaternion(new THREE.Quaternion().setFromRotationMatrix(base));
  const push = axis.multiplyScalar(opts.push * dt);
  const side = new THREE.Vector3(0, 0, (opts.side ?? 0) * dt);
  // Tumble about the stage centre.
  const pivot = new THREE.Matrix4().makeTranslation(0, centreY, 0);
  const tumble = new THREE.Matrix4().makeRotationZ(-opts.tumble * Math.min(1, dt * 6));
  const back = new THREE.Matrix4().makeTranslation(0, -centreY, 0);
  out.copy(base).multiply(pivot).multiply(tumble).multiply(back);
  const t = new THREE.Matrix4().makeTranslation(vel.x + push.x + side.x, vel.y + push.y + side.y, vel.z + push.z + side.z);
  return out.premultiply(t);
}

/* ------------------------------ camera ------------------------------ */

/**
 * Camera keyframes, shot by shot. Each stop: p, azimuth (degrees around the
 * aim point, 0 = +Z, positive toward +X), elevation (degrees), distance (m),
 * aim (metres up the stack from its base), and frame (where the subject sits
 * on screen: 0 = centre, +1 = right edge on wide screens / bottom on phones).
 */
type Stop = [p: number, az: number, el: number, dist: number, aim: number, frame: number];

const STOPS: Stop[] = [
  // Shot 1: the crew stacks it. Macro on the bells, tilt up, close on each sticker, pull back.
  [0.0, 28, 3, 62, 6, 0.35],
  [0.05, 24, 5, 90, 26, 0.4],
  [0.1, 16, 6, 130, 70, 0.42],
  [0.132, -4, 3, 34, 36, 0.42],
  [0.15, -6, 3, 28, 88, 0.42],
  [0.172, 18, 4, 330, 62, 0.45],
  // Shot 2: lift-off from the ground among the crowd, looking up.
  [0.19, 24, -8, 430, 56, 0.45],
  [0.22, 22, -6, 440, 70, 0.45],
  // Shot 3: tracking beside it, through the clouds and max-Q.
  [0.27, 6, -4, 360, 22, 0.5],
  [0.42, 2, -7, 380, 18, 0.5],
  [0.5, 0, -3, 320, 40, 0.5],
  // Shot 4: staging, the camera swings around the separation plane.
  [0.55, 0, 0, 130, 44, 0.45],
  [0.585, 48, -22, 82, 40, 0.35],
  [0.625, -38, 12, 140, 58, 0.4],
  [0.66, 0, 6, 220, 64, 0.5],
  // Shot 5: pull right back; the view becomes a screen in mission control.
  [0.74, 0, 12, 1400, 80, 0.1],
  [0.86, 0, 13, 1500, 88, 0.1],
  // Shot 6: orbit, then push in on the PassionSeed sticker.
  [0.885, 4, 14, 260, 92, 0.5],
  [0.93, -6, 12, 30, 88, 0.25],
  // On the Demo Day screen the sticker sits dead centre and fills it.
  [0.965, -8, 10, 21, 88.2, 0],
  [1.0, -10, 10, 17, 88.2, 0],
];

/** When the camera rides with the vehicle (1) instead of staying on the ground (0). */
function followAt(p: number): number {
  return skey(p, [0.215, 0.27], [0, 1]);
}

export type CameraShot = { az: number; el: number; dist: number; aim: number; frame: number; follow: number; shake: number };

export function cameraAt(p: number): CameraShot {
  const at = STOPS.map((s) => s[0]);
  const pick = (k: number) => skey(p, at, STOPS.map((s) => s[k] as number));
  // Logarithmic distance so pull-backs and push-ins feel even.
  const logDist = skey(p, at, STOPS.map((s) => Math.log(s[3])));
  return {
    az: pick(1),
    el: pick(2),
    dist: Math.exp(logDist),
    aim: pick(4),
    frame: pick(5),
    follow: followAt(p),
    // Shake: ignition rumble, then max-Q buffeting peaking in the clouds, then calm in vacuum.
    shake: Math.max(key(p, [0.18, 0.2, 0.24], [0, 0.6, 0.15]), key(p, [0.26, 0.34, 0.38, 0.48], [0.1, 1, 1, 0])),
  };
}

/** Cheap smooth noise for the shake. */
export function wobble(t: number, seed: number): number {
  return Math.sin(t * 13.1 + seed) * 0.5 + Math.sin(t * 29.7 + seed * 2.3) * 0.3 + Math.sin(t * 61.3 + seed * 4.1) * 0.2;
}
