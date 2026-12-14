import { useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { MotionValue } from "framer-motion";

/**
 * The sky behind the launch, as one full-screen shader drawn before the
 * rocket. Scroll sets the altitude; the camera rides with the vehicle, so the
 * world moves past it:
 *   - atmosphere: pale blue at the pad, deepening to black by stage 1 cutoff
 *     (~70 km), with a thin blue band left at the horizon
 *   - sun glare from the upper left, where the scene's key light comes from,
 *     tightening to a hard point in vacuum
 *   - a cumulus deck the rocket climbs through, lit from the sun side, then
 *     cirrus streaks higher up
 *   - stars once the air is thin
 *   - the ground at the pad, and Earth's limb with its atmosphere from orbit
 */

const VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.9999, 1.0);
  }
`;

const FRAG = /* glsl */ `
  precision highp float;
  uniform vec2 uRes;
  uniform float uTime;
  uniform float uAlt;
  uniform float uHorizon;
  uniform float uCloudY;
  uniform float uCirrusY;
  uniform float uStars;
  uniform float uLimb;
  uniform float uFront;
  varying vec2 vUv;

  float hash(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
  }
  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 r = mat2(1.6, 1.2, -1.2, 1.6);
    for (int i = 0; i < 5; i++) {
      v += a * noise(p);
      p = r * p;
      a *= 0.5;
    }
    return v;
  }

  /** Cumulus at height y: (colour, density), shaded by sampling toward the sun. */
  vec4 cumulus(vec2 p, float y, float seed) {
    float band = exp(-pow((p.y - y) / 0.2, 2.0));
    if (band < 0.002) return vec4(0.0);
    vec2 cq = vec2(p.x * 1.3 + uTime * 0.008 + seed, (p.y - y) * 2.6 + y * 1.7);
    float c = fbm(cq * 2.3);
    float dens = smoothstep(0.42, 0.72, c) * band;
    float toward = fbm((cq + vec2(-0.05, 0.045)) * 2.3);
    float lit = clamp(0.62 + (c - toward) * 3.4, 0.22, 1.25);
    vec3 cloud = mix(vec3(0.52, 0.6, 0.74), vec3(1.0, 0.985, 0.96), lit);
    cloud = mix(cloud, cloud * vec3(0.55, 0.64, 0.9), uAlt);
    return vec4(cloud, dens);
  }

  void main() {
    vec2 uv = vUv;
    float aspect = uRes.x / max(uRes.y, 1.0);
    vec2 p = vec2(uv.x * aspect, uv.y);

    // Foreground pass: only the near edge of the deck, drawn over the rocket as it punches through.
    if (uFront > 0.5) {
      vec4 near = cumulus(p, uCloudY - 0.16, 3.7);
      gl_FragColor = vec4(near.rgb, near.a * 0.92);
      return;
    }

    // Atmosphere: horizon-to-zenith gradient that darkens with altitude.
    vec3 zenith = mix(vec3(0.07, 0.24, 0.70), vec3(0.003, 0.005, 0.018), uAlt);
    vec3 horizon = mix(vec3(0.60, 0.77, 1.0), vec3(0.04, 0.10, 0.32), uAlt);
    float h = clamp((uv.y - uHorizon) / max(1.0 - uHorizon, 0.001), 0.0, 1.0);
    vec3 col = mix(horizon, zenith, pow(h, mix(0.55, 0.32, uAlt)));

    // Sun: a wide forward-scattering glare in air, a hard point in vacuum.
    vec2 sun = vec2(0.12 * aspect, 0.93);
    float d = length(p - sun);
    col += vec3(1.0, 0.93, 0.80) * (mix(0.38, 0.12, uAlt) * exp(-d * mix(2.6, 6.0, uAlt)) + 0.95 * exp(-d * mix(38.0, 120.0, uAlt)));

    // Stars, twinkling only while there is still some air.
    vec2 sp = p * 260.0;
    vec2 si = floor(sp);
    float s = hash(si);
    float twinkle = mix(0.6 + 0.4 * sin(uTime * 3.0 + s * 50.0), 1.0, uAlt);
    float star = step(0.9972, s) * smoothstep(0.32, 0.0, length(fract(sp) - 0.5)) * twinkle;
    col += vec3(0.92, 0.95, 1.0) * star * uStars;

    // Cumulus deck behind the rocket.
    vec4 deck = cumulus(p, uCloudY, 0.0);
    col = mix(col, deck.rgb, deck.a * 0.96);

    // Cirrus: thin, wind-stretched streaks higher up.
    float wband = exp(-pow((uv.y - uCirrusY) / 0.11, 2.0));
    if (wband > 0.002) {
      vec2 wq = vec2(p.x * 0.55 + uTime * 0.015, (uv.y - uCirrusY) * 11.0);
      float w = fbm(wq * vec2(3.2, 1.0)) * wband;
      col = mix(col, vec3(0.94, 0.96, 1.0), smoothstep(0.42, 0.75, w) * 0.5 * (1.0 - 0.6 * uAlt));
    }

    // The ground at the pad, fading into haze at the horizon.
    if (uv.y < uHorizon) {
      float g = uHorizon - uv.y;
      vec3 ground = mix(vec3(0.13, 0.15, 0.16), vec3(0.035, 0.045, 0.06), clamp(g * 5.0, 0.0, 1.0));
      col = mix(ground, horizon, exp(-g * 45.0) * 0.55);
    }

    // Earth's limb from orbit: ocean, cloud swirls, day side toward the sun, a glowing rim of air.
    if (uLimb > 0.001) {
      float R = 3.2;
      vec2 c0 = vec2(0.5 * aspect, -R - 0.06 + 0.26 * uLimb);
      float dist = length(p - c0) - R;
      if (dist < 0.0) {
        // Seen from orbit the surface curves away: stretch features toward the limb.
        vec2 q = (p - c0) * vec2(3.0, 7.0);
        float land = fbm(q * 1.6 + vec2(uTime * 0.004, 0.0));
        vec3 surface = mix(vec3(0.012, 0.05, 0.15), vec3(0.04, 0.13, 0.3), land);
        surface = mix(surface, vec3(0.1, 0.17, 0.1), smoothstep(0.6, 0.68, land) * 0.55);
        float swirl = fbm(q * vec2(5.5, 4.0) + vec2(uTime * 0.01, land * 1.5));
        float streak = fbm(q * vec2(11.0, 3.0) + 9.0);
        surface = mix(surface, vec3(0.9, 0.93, 0.98), smoothstep(0.58, 0.8, swirl) * 0.7 + smoothstep(0.62, 0.85, streak) * 0.25);
        // Brighter toward the limb, where sunlight grazes the atmosphere.
        float day = clamp((p.y - c0.y - R) * 2.2 + 0.9, 0.3, 1.0);
        col = mix(col, surface * day, uLimb);
        col += vec3(0.35, 0.6, 1.0) * exp(dist * 60.0) * 0.55 * uLimb;
      } else {
        col += vec3(0.30, 0.55, 1.0) * exp(-dist * 38.0) * 0.6 * uLimb;
      }
    }

    gl_FragColor = vec4(col, 1.0);
  }
`;

function key(p: number, at: readonly number[], v: readonly number[]): number {
  if (p <= at[0]) return v[0];
  for (let i = 1; i < at.length; i++) {
    if (p <= at[i]) return v[i - 1] + ((v[i] - v[i - 1]) * (p - at[i - 1])) / (at[i] - at[i - 1]);
  }
  return v[v.length - 1];
}

/** `front` draws only the near clouds, over the rocket; the default draws the whole sky behind it. */
const _dir = new THREE.Vector3();
const _far = new THREE.Vector3();

/** Where the true horizon falls on screen (0 = bottom, 1 = top) for this camera. */
function horizonOnScreen(camera: THREE.Camera): number {
  camera.getWorldDirection(_dir);
  _dir.y = 0;
  if (_dir.lengthSq() < 1e-6) return -1;
  _far.copy(camera.position).addScaledVector(_dir.normalize(), 1e6);
  _far.y = camera.position.y;
  _far.project(camera);
  return (_far.y + 1) / 2;
}

export function Sky({ progress, front = false }: { progress: MotionValue<number>; front?: boolean }) {
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: VERT,
        fragmentShader: FRAG,
        uniforms: {
          uRes: { value: new THREE.Vector2(1, 1) },
          uTime: { value: 0 },
          uAlt: { value: 0 },
          uHorizon: { value: 0.1 },
          uCloudY: { value: 1.4 },
          uCirrusY: { value: 1.5 },
          uStars: { value: 0 },
          uLimb: { value: 0 },
          uFront: { value: front ? 1 : 0 },
        },
        depthTest: false,
        depthWrite: false,
        transparent: front,
      }),
    [front],
  );

  useFrame((state) => {
    const p = progress.get();
    const u = material.uniforms;
    u.uRes.value.set(state.size.width, state.size.height);
    u.uTime.value = state.clock.elapsedTime;
    // Altitude: 0 on the pad, near-vacuum by stage 1 cutoff, space after.
    u.uAlt.value = key(p, [0.2, 0.42, 0.57, 0.87], [0, 0.55, 0.92, 1]);
    // On the ground the horizon is wherever the camera's tilt puts it; once the camera rides the rocket up, it drops away.
    const climb = key(p, [0.22, 0.32], [0, 1]);
    u.uHorizon.value = horizonOnScreen(state.camera) * (1 - climb) + -0.7 * climb;
    // The rocket climbs through the cloud deck, then past cirrus.
    u.uCloudY.value = key(p, [0, 0.2, 0.27, 0.36], [1.45, 1.1, 0.5, -0.45]);
    u.uCirrusY.value = key(p, [0.3, 0.38, 0.48], [1.25, 0.6, -0.3]);
    u.uStars.value = key(p, [0.42, 0.6], [0, 1]);
    u.uLimb.value = key(p, [0.86, 0.96], [0, 1]);
  });

  return (
    <mesh material={material} frustumCulled={false} renderOrder={front ? 50 : -10}>
      <planeGeometry args={[2, 2]} />
    </mesh>
  );
}
