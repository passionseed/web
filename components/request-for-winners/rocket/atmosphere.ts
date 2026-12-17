import * as THREE from "three";

import { key } from "./flightRig";

/**
 * One physical world shared by the sky (Sky.tsx) and the ground under the pad
 * (SaturnScene's ground mesh), so they meet without a seam:
 *
 *   - the sun: one direction, used by the key light, the sky glare, the
 *     clouds and the ocean glint
 *   - the planet: a sphere the camera's rays hit, so the horizon dips and
 *     curves as the rocket climbs (radius shrinks a little in orbit, so the
 *     curve reads at a 34 degree lens)
 *   - the ground: Florida scrub and marsh ponds around a concrete hardstand,
 *     the crawlerway leading in, a beach and the Atlantic downrange (+X)
 *   - a cumulus deck the camera climbs through, lit from the sun side, casting
 *     shadows on the ground
 *   - aerial perspective: everything far away fades into the blue haze
 *
 * The flight in world units is short (a few km), so the sky works in
 * "virtual" metres: the camera's height and ground track are scaled up with
 * progress to real altitudes (about 2 km at the cloud deck, 67 km at stage 1
 * cutoff, 185 km in orbit). Below 1 the scale is 1, so the pad matches.
 */

/** Toward the sun: low on the left, a little toward the camera, about 26 degrees up. */
export const SUN_DIR = new THREE.Vector3(-0.8, 0.45, 0.22).normalize();
/** Direct sunlight (linear): the key light uses the same colour and intensity. */
export const SUN_COLOR = new THREE.Color(1.0, 0.93, 0.83);
export const SUN_INTENSITY = 3.1;
/** Average sky light on an upward surface (linear), matching the environment map's upper half. */
export const SKY_AMBIENT = new THREE.Color(0.15, 0.24, 0.46);

const EARTH_R = 6.371e6;

/**
 * Whether this device can render into half-float targets (the sky and the
 * environment map need it). Probed once with a throwaway WebGL2 context.
 */
export const HALF_FLOAT_OK = (() => {
  if (typeof document === "undefined") return true;
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    if (!gl) return false;
    const ok = !!(gl.getExtension("EXT_color_buffer_half_float") || gl.getExtension("EXT_color_buffer_float"));
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return ok;
  } catch {
    return false;
  }
})();

/** Uniforms shared, by reference, by every material that draws the world. */
export const ATM = {
  uSunDir: { value: SUN_DIR.clone() },
  uSunCol: { value: new THREE.Vector3(SUN_COLOR.r, SUN_COLOR.g, SUN_COLOR.b).multiplyScalar(SUN_INTENSITY) },
  uSkyAmb: { value: new THREE.Vector3(SKY_AMBIENT.r, SKY_AMBIENT.g, SKY_AMBIENT.b) },
  uTime: { value: 0 },
  /** Camera altitude above the ground, virtual metres. */
  uAlt: { value: 50 },
  /** Camera position in virtual metres (x, alt, z). */
  uCam: { value: new THREE.Vector3(0, 50, 0) },
  uR: { value: EARTH_R },
  /** Angle one pixel spans (radians), for anti-aliasing distant detail. */
  uPixAng: { value: 0.001 },
  uCloudBase: { value: 1500 },
  uCloudTop: { value: 2700 },
  /** Exhaust scorch on the hardstand, 0..1. */
  uSoot: { value: 0 },
  /** World to virtual scale: the pad, its ground and the crew are drawn shrunk by this about the pad's base. */
  uK: { value: 1 },
};

/**
 * The opening descent (1 in orbit, 0 on the pad) and the distance from the
 * camera to what it looks at, in virtual metres; set by the scene each frame.
 */
export const VIEW = { descent: 0, subject: 300 };

/** Extra scale while falling from orbit to the pad: the whole pad world shrinks to a speck, about 200 km down. */
export function descentScale(descent: number): number {
  return descent > 0 ? Math.exp(Math.log(650) * Math.pow(descent, 1.4)) : 1;
}

/** World to virtual metres for the static world (pad, ground, crew), by scroll progress and the descent. */
export function sceneScale(p: number): number {
  return worldScale(p) * descentScale(VIEW.descent);
}

/** Ground scale: world metres to virtual metres, by scroll progress. */
export function worldScale(p: number): number {
  // 1 until the rocket clears the tower, so the pad stays true; then up through the deck in time with max-Q.
  return key(p, [0.3, 0.36, 0.42, 0.56, 0.87], [1, 12, 40, 40, 38]);
}

/** Update the per-frame uniforms from the camera (world metres; the ground is at y = -7.6). */
export function updateAtmosphere(p: number, camera: THREE.PerspectiveCamera, height: number, time: number) {
  const k = sceneScale(p);
  const alt = Math.max(1.5, (camera.position.y + 7.6) * k);
  ATM.uAlt.value = alt;
  ATM.uCam.value.set(camera.position.x * k, alt, camera.position.z * k);
  ATM.uR.value = key(p, [0.56, 0.92], [EARTH_R, 4.2e6]);
  ATM.uPixAng.value = (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))) / Math.max(height, 1);
  ATM.uTime.value = time;
  ATM.uK.value = k;
}

/**
 * GLSL shared by the sky and the ground. Everything is linear radiance; the
 * materials apply three's tone mapping after, so the sky and the lit meshes
 * go through the same curve.
 */
export const ATM_GLSL = /* glsl */ `
  uniform vec3 uSunDir;
  uniform vec3 uSunCol;
  uniform vec3 uSkyAmb;
  uniform float uTime;
  uniform float uAlt;
  uniform vec3 uCam;
  uniform float uR;
  uniform float uPixAng;
  uniform float uCloudBase;
  uniform float uCloudTop;
  uniform float uSoot;
  uniform float uK;

  float a_hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float a_noise(vec2 p) {
    vec2 i = floor(p); vec2 f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(a_hash(i), a_hash(i + vec2(1.0, 0.0)), u.x), mix(a_hash(i + vec2(0.0, 1.0)), a_hash(i + vec2(1.0, 1.0)), u.x), u.y);
  }
  // fbm whose octaves fade to their mean once they are finer than a pixel (fp: footprint in noise cells).
  float a_fbm(vec2 p, float fp, int oct) {
    float v = 0.0; float a = 0.5; float f = 1.0;
    mat2 r = mat2(1.6, 1.2, -1.2, 1.6);
    for (int i = 0; i < 7; i++) {
      if (i >= oct) break;
      float keep = 1.0 - smoothstep(0.3, 0.9, fp * f);
      v += a * mix(0.5, a_noise(p), keep);
      p = r * p; f *= 2.0; a *= 0.5;
    }
    return v / (1.0 - pow(0.5, float(oct)));
  }
  // Coverage of a thin feature (a line, an edge) of width w at signed distance d, anti-aliased.
  float a_band(float d, float w, float fp) { return 1.0 - smoothstep(w * 0.5 - fp, w * 0.5 + fp, abs(d)); }

  // Ground albedo (linear) at xz (metres from the pad, +x downrange/east), and how much of it is water.
  vec4 a_terrain(vec2 xz, float fp) {
    float big = a_fbm(xz / 2600.0, fp / 2600.0, 5);
    float mid = a_fbm(xz / 340.0 + 3.1, fp / 340.0, 5);
    float fine = a_fbm(xz / 38.0 + 7.7, fp / 38.0, 4);
    // Saw palmetto and slash pine, drier grass in the open, darker in the hammocks.
    vec3 col = mix(vec3(0.05, 0.075, 0.032), vec3(0.13, 0.12, 0.065), smoothstep(0.32, 0.72, mid));
    col *= 0.72 + 0.56 * fine;
    col = mix(col, col * vec3(1.2, 1.06, 0.78), smoothstep(0.48, 0.8, big));
    float water = 0.0;
    float r = length(xz);
    // Marsh ponds, never on the pad.
    water = max(water, smoothstep(0.655, 0.675 + fp / 400.0, mid * 0.62 + big * 0.38) * step(300.0, r));
    // The coast: beach, then the Atlantic, downrange.
    // The coast wanders at every scale, so from orbit it reads as a coastline, not a ruled line.
    float coastX = 2300.0 + 900.0 * (a_fbm(vec2(xz.y / 7000.0, 1.7), fp / 7000.0, 4) - 0.5)
      + 60000.0 * (a_fbm(vec2(xz.y / 260000.0, 5.3), fp / 260000.0, 3) - 0.5) + 9000.0 * (a_fbm(vec2(xz.y / 40000.0, 8.1), fp / 40000.0, 3) - 0.5);
    // Man-made lines (roads, the crawlerway) belong to the pad's neighbourhood only.
    float local = 1.0 - smoothstep(12000.0, 25000.0, r);
    col = mix(col, vec3(0.46, 0.4, 0.29), smoothstep(coastX - 95.0 - fp, coastX - 75.0, xz.x));
    // A dune road behind the beach.
    col = mix(col, vec3(0.05, 0.05, 0.05), a_band(xz.x - (coastX - 420.0), 9.0, fp) * 0.85 * local);
    float sea = smoothstep(coastX - fp * 0.5, coastX + 2.0 + fp, xz.x);
    // The Banana River behind the pad.
    float lagoonX = -3900.0 + 1200.0 * (a_fbm(vec2(xz.y / 6000.0, 4.2), fp / 6000.0, 4) - 0.5);
    float lagoon = smoothstep(lagoonX + 2.0 + fp, lagoonX - fp * 0.5, xz.x);
    water = max(water, max(sea, lagoon));
    // The crawlerway: two gravel lanes, a grass median, leading into the pad.
    vec2 u = normalize(vec2(0.32, 1.0));
    float along = dot(xz, u);
    float across = dot(xz, vec2(u.y, -u.x));
    float lanes = (a_band(across - 13.5, 12.0, fp) + a_band(across + 13.5, 12.0, fp)) * step(60.0, along) * (1.0 - smoothstep(3000.0, 5000.0, along));
    col = mix(col, vec3(0.2, 0.185, 0.16) * (0.85 + 0.3 * fine), lanes);
    // The perimeter road around the hardstand.
    col = mix(col, vec3(0.045, 0.045, 0.045), a_band(r - 150.0, 8.0, fp) * 0.9);
    // The hardstand: an octagon of concrete with expansion joints, scorched along the flame trench.
    float oct8 = max(max(abs(xz.x), abs(xz.y)), (abs(xz.x) + abs(xz.y)) * 0.7071);
    float hard = 1.0 - smoothstep(118.0 - fp, 120.0 + fp, oct8);
    vec3 concrete = vec3(0.2, 0.196, 0.185) * (0.82 + 0.28 * fine) * (0.92 + 0.16 * mid);
    float joints = max(a_band(fract(xz.x / 9.0 + 0.5) * 9.0 - 4.5, 0.25, fp), a_band(fract(xz.y / 9.0 + 0.5) * 9.0 - 4.5, 0.25, fp));
    concrete *= 1.0 - 0.35 * joints;
    float scorch = uSoot * exp(-pow(xz.y / 16.0, 2.0)) * (1.0 - smoothstep(30.0, 130.0, abs(xz.x))) * (0.6 + 0.4 * fine);
    concrete = mix(concrete, vec3(0.035, 0.03, 0.028), clamp(scorch, 0.0, 0.85));
    col = mix(col, concrete, hard);
    water *= 1.0 - hard;
    return vec4(col, water);
  }

  // Sky radiance looking along d (not the sun's disc).
  vec3 a_sky(vec3 d) {
    float thin = exp(-uAlt / 8000.0);
    float sinDip = sqrt(max(1.0 - pow(uR / (uR + uAlt), 2.0), 0.0));
    float e = clamp(d.y + sinDip, 0.0, 1.0);
    vec3 zen = mix(vec3(0.0004, 0.0007, 0.0028), vec3(0.03, 0.11, 0.52), thin);
    vec3 hor = mix(vec3(0.03, 0.08, 0.26), vec3(0.34, 0.53, 0.9), sqrt(thin));
    vec3 col = mix(hor, zen, pow(e, mix(0.3, 0.48, thin)));
    // From high up, the air is a thin glowing band along the horizon.
    col += vec3(0.1, 0.28, 0.75) * exp(-e * 55.0) * (1.0 - thin) * 0.8;
    float mu = max(dot(d, uSunDir), 0.0);
    col += uSunCol * (0.012 + 0.05 * thin) * pow(mu, 7.0);
    col += uSunCol * 0.12 * thin * pow(mu, 90.0);
    return col;
  }

  // Distance along d (from the camera) to the planet, or -1.
  float a_hitGround(vec3 d) {
    float b = (uR + uAlt) * d.y;
    float c = uAlt * (2.0 * uR + uAlt);
    float disc = b * b - c;
    if (disc < 0.0 || b > 0.0) return -1.0;
    return -b - sqrt(disc);
  }

  // Aerial perspective: light lost to the haze and the haze's own glow, over t metres along d.
  vec3 a_air(vec3 col, float t, vec3 d) {
    float H = 8000.0;
    float avgDens = uAlt < 20.0 ? 1.0 : H * (1.0 - exp(-uAlt / H)) / uAlt;
    // Rayleigh: blue scatters most, red least (sea-level extinction lengths, metres).
    // From orbit the air is a thin, clear shell (ref 10): less veil over the ocean and the clouds.
    float clear = mix(1.0, 0.5, smoothstep(30000.0, 150000.0, uAlt));
    vec3 T = exp(-t * avgDens * clear / vec3(95000.0, 52000.0, 30000.0));
    float mu = max(dot(d, uSunDir), 0.0);
    vec3 haze = vec3(0.3, 0.48, 0.86) + uSunCol * 0.06 * pow(mu, 5.0);
    return col * T + haze * (1.0 - T);
  }

  // Cumulus: coverage of the deck over xz (scattered, with broader weather).
  float a_cover(vec2 xz, float fp) {
    float c = a_fbm(xz / 2200.0 + vec2(uTime * 0.0004, 0.0), fp / 2200.0, 6);
    float w = a_fbm(xz / 26000.0 + 11.0, fp / 26000.0, 3);
    return c + (w - 0.5) * 0.5;
  }
  // Density at height h (metres above the ground) over xz.
  float a_cloud(vec2 xz, float h, float fp) {
    float hn = (h - uCloudBase) / (uCloudTop - uCloudBase);
    if (hn < 0.0 || hn > 1.0) return 0.0;
    // Flat bases, domed tops.
    float th = 0.63 + 0.24 * pow(hn, 1.5) + 0.25 * pow(1.0 - hn, 14.0);
    float blur = clamp(fp / 2200.0, 0.0, 1.0) * 0.12;
    return smoothstep(th - blur, th + 0.09 + blur, a_cover(xz, fp));
  }
  // Height above the curved ground at distance t along d: the surface falls away by t^2 / 2R.
  float a_height(vec3 o, vec3 d, float t) { return o.y + d.y * t + t * t / (2.0 * uR); }
  // Where a ray crosses height L (both roots), or -1s.
  vec2 a_level(float oy, float dy, float L) {
    float disc = dy * dy - 2.0 * (oy - L) / uR;
    if (disc < 0.0) return vec2(-1.0);
    float s = sqrt(disc);
    return uR * vec2(-dy - s, -dy + s);
  }
  // The stretch of the ray inside the deck's shell.
  vec2 a_slab(vec3 o, vec3 d) {
    vec2 b = a_level(o.y, d.y, uCloudBase);
    vec2 t = a_level(o.y, d.y, uCloudTop);
    if (o.y < uCloudBase) return vec2(b.y, t.y);
    if (o.y > uCloudTop) {
      if (t.x < 0.0) return vec2(-1.0);
      return vec2(t.x, b.x > 0.0 ? b.x : t.y);
    }
    return vec2(0.0, b.x > 0.0 ? b.x : t.y);
  }

  // March the deck between tMin and tMax along d from o. Returns premultiplied colour and coverage.
  vec4 a_clouds(vec3 o, vec3 d, float tMin, float tMax, int steps, float jitter) {
    vec2 seg = a_slab(o, d);
    float t0 = max(seg.x, tMin);
    float t1 = min(seg.y, tMax);
    t1 = min(t1, t0 + 16000.0);
    if (seg.y < 0.0 || t1 <= t0) return vec4(0.0);
    float dt = (t1 - t0) / float(steps);
    vec3 acc = vec3(0.0);
    float T = 1.0;
    float mu = max(dot(d, uSunDir), 0.0);
    for (int i = 0; i < 16; i++) {
      if (i >= steps || T < 0.03) break;
      float t = t0 + (float(i) + jitter) * dt;
      vec3 pos = o + d * t;
      float h = a_height(o, d, t);
      float fp = t * uPixAng + dt * length(d.xz) * 0.5;
      float den = a_cloud(pos.xz, h, fp);
      if (den < 0.002) continue;
      float hn = (h - uCloudBase) / (uCloudTop - uCloudBase);
      // Self-shadow: how much cloud lies toward the sun.
      float toward = a_cloud(pos.xz + uSunDir.xz * 320.0, h + uSunDir.y * 320.0, fp + 300.0);
      float lit = exp(-toward * 2.6) * (0.5 + 0.5 * hn);
      // Silver lining: thin edges glow when looking toward the sun.
      float phase = 1.0 + 2.5 * pow(mu, 10.0) * (1.0 - den);
      vec3 c = 0.9 * (uSunCol * lit * phase / 3.14159 + uSkyAmb * (0.55 + 0.75 * hn));
      float a = 1.0 - exp(-den * dt / 70.0);
      c = a_air(c, t, d);
      acc += T * a * c;
      T *= 1.0 - a;
    }
    return vec4(acc, 1.0 - T);
  }

  // How much the deck shades the ground at xz.
  float a_cloudShadow(vec2 xz) {
    vec3 up = uSunDir / max(uSunDir.y, 0.05);
    vec2 at = xz + up.xz * (uCloudBase + uCloudTop) * 0.5;
    return smoothstep(0.66, 0.8, a_cover(at, 200.0));
  }
`;
