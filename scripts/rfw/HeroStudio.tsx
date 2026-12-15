"use client";

/**
 * The studio that renders the Request for Winners hero stills: the Saturn V
 * from the launch section standing on a winners' podium. It is not part of
 * the site. To redo the stills, add a route that renders <HeroStudio />, open
 * it at the size you want and screenshot each layer:
 *
 *   ?layer=sky      the sky alone
 *   ?layer=podium   ground and podium on transparent (with the rocket's shadow)
 *   ?layer=rocket   the rocket on transparent
 *   ?layer=flame    the engines' exhaust on transparent
 *   ?layer=smoke    the ground cloud at lift-off on transparent
 *   ?layer=all      everything, to judge the framing
 *   ?layer=after    the closing shot: blue hour, the rocket gone, its trail in the sky
 *   &shot=wide|tall the camera for landscape or portrait
 */

import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, RoundedBox, useGLTF } from "@react-three/drei";
import * as THREE from "three";

import { SUN_COLOR, SUN_DIR } from "@/components/request-for-winners/rocket/atmosphere";
import { holoMaterial, logoSticker, stickerGeometry } from "@/components/request-for-winners/rocket/holoStickers";
import { SATURN_URL } from "@/components/request-for-winners/rocket/SaturnScene";
import { addSurfaceDetail, surfaceFor, type SurfaceUniforms } from "@/components/request-for-winners/rocket/surfaceDetail";

const GROUND_Y = -7.6;
/** Podium blocks: centre x, width, height, number. The rocket stands on 1. */
const BLOCKS = [
  { n: "1", x: 0, w: 27, h: 23, d: 27 },
  { n: "2", x: -25, w: 23, h: 15.5, d: 24 },
  { n: "3", x: 25, w: 23, h: 10, d: 24 },
] as const;
const TOP = GROUND_Y + BLOCKS[0].h;

type Shot = { pos: [number, number, number]; aim: [number, number, number]; shift: [number, number]; fov: number };
const SHOTS: Record<"wide" | "tall", Shot> = {
  wide: { pos: [-52, -2.6, 206], aim: [0, 20, 0], shift: [-0.2, -0.2], fov: 42 },
  tall: { pos: [-77, -2.6, 326], aim: [0, 20, 0], shift: [0, -0.235], fov: 42 },
};

/** The closing shot: the podium low on the left, room for the form on the right (and below, on phones). */
const AFTER: Record<"wide" | "tall", Shot> = {
  wide: { pos: [-70, -2.6, 262], aim: [0, 20, 0], shift: [0.23, -0.24], fov: 42 },
  tall: { pos: [-70, -2.6, 330], aim: [0, 20, 0], shift: [0, -0.2], fov: 42 },
};
const IS_AFTER = typeof window !== "undefined" && window.location.search.includes("layer=after");

// Golden hour: the sun a few degrees up, on the left and a little behind the camera.
SUN_DIR.set(-0.93, 0.1, 0.3).normalize();
SUN_COLOR.setRGB(1.0, 0.58, 0.3);
let SUN_POWER = 5.0;
// The closing shot: the sun has just set behind the podium, so the sky lights the scene.
if (IS_AFTER) {
  SUN_DIR.set(-0.5, -0.035, -0.86).normalize();
  SUN_POWER = 0;
}

const SURFACE: SurfaceUniforms = { uSoot: { value: 0 }, uFrost: { value: 0.3 } };

function rand(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

/** Board-marked concrete, drawn once: mottling, rain streaks, form seams and tie holes. */
function concrete(seed: number, floor = false): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const r = rand(seed);
  const make = () => {
    const c = document.createElement("canvas");
    c.width = c.height = 2048;
    return c;
  };
  const colour = make();
  const bump = make();
  const a = colour.getContext("2d")!;
  const b = bump.getContext("2d")!;
  a.fillStyle = "#b9b4aa";
  a.fillRect(0, 0, 2048, 2048);
  b.fillStyle = "#808080";
  b.fillRect(0, 0, 2048, 2048);
  for (let i = 0; i < 900; i++) {
    const x = r() * 2048;
    const y = r() * 2048;
    const s = 30 + r() * 220;
    const g = a.createRadialGradient(x, y, 0, x, y, s);
    const dark = r() > 0.5;
    g.addColorStop(0, dark ? "rgba(84,80,74,0.07)" : "rgba(226,221,210,0.07)");
    g.addColorStop(1, "rgba(128,128,128,0)");
    a.fillStyle = g;
    a.fillRect(x - s, y - s, s * 2, s * 2);
  }
  for (let i = 0; i < (floor ? 0 : 150); i++) {
    const x = r() * 2048;
    const len = 200 + r() * 1300;
    const g = a.createLinearGradient(0, 0, 0, len);
    g.addColorStop(0, `rgba(60,56,50,${0.05 + r() * 0.14})`);
    g.addColorStop(1, "rgba(60,56,50,0)");
    a.fillStyle = g;
    a.fillRect(x, 0, 3 + r() * 22, len);
  }
  for (let i = 0; i < 9000; i++) {
    const v = r();
    b.fillStyle = v > 0.5 ? "rgba(160,160,160,0.25)" : "rgba(80,80,80,0.3)";
    b.fillRect(r() * 2048, r() * 2048, 1 + r() * 5, 1 + r() * 5);
  }
  const step = 2048 / 4;
  for (let i = 1; i < (floor ? 2 : 4); i++) {
    for (const ctx of [a, b]) {
      ctx.fillStyle = ctx === a ? "rgba(52,49,44,0.55)" : "#202020";
      ctx.fillRect(0, i * step - 2, 2048, 5);
      ctx.fillRect(i * step - 2, 0, 5, 2048);
    }
  }
  for (let i = 0; i < (floor ? 0 : 4); i++)
    for (let j = 0; j < 4; j++)
      for (const [dx, dy] of [
        [0.18, 0.2],
        [0.82, 0.2],
        [0.18, 0.8],
        [0.82, 0.8],
      ]) {
        for (const ctx of [a, b]) {
          ctx.fillStyle = ctx === a ? "rgba(46,43,38,0.8)" : "#101010";
          ctx.beginPath();
          ctx.arc((i + dx) * step, (j + dy) * step, 9, 0, Math.PI * 2);
          ctx.fill();
        }
      }
  const map = new THREE.CanvasTexture(colour);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 16;
  const bumpMap = new THREE.CanvasTexture(bump);
  bumpMap.anisotropy = 16;
  return { map, bump: bumpMap };
}

/** A painted number: solid, with the wear of a few seasons. */
function numeral(n: string, colour: string): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = 1024;
  const ctx = c.getContext("2d")!;
  ctx.font = "800 1000px 'Helvetica Neue', Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = colour;
  ctx.fillText(n, 512, 870);
  ctx.globalCompositeOperation = "destination-out";
  const r = rand(91 + n.charCodeAt(0));
  for (let i = 0; i < 2600; i++) {
    ctx.fillStyle = `rgba(0,0,0,${r() * 0.5})`;
    const s = r() * r() * 9;
    ctx.fillRect(r() * 1024, r() * 1024, s * (1 + r() * 3), s);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 16;
  return t;
}

function Podium() {
  const textures = useMemo(() => BLOCKS.map((_, i) => concrete(17 + i * 101)), []);
  const numbers = useMemo(() => BLOCKS.map((b) => numeral(b.n, b.n === "1" ? "#f0a92c" : "#f4efe4")), []);
  return (
    <group>
      {BLOCKS.map((b, i) => (
        <group key={b.n} position={[b.x, GROUND_Y, b.n === "1" ? 0 : 0.6]}>
          <mesh position={[0, b.h / 2, 0]} castShadow receiveShadow>
            <boxGeometry args={[b.w, b.h, b.d]} />
            <meshStandardMaterial map={textures[i].map} bumpMap={textures[i].bump} bumpScale={2.2} roughness={0.92} />
          </mesh>
          {/* A steel edge around the top, where the crew clips on. */}
          <RoundedBox args={[b.w + 0.5, 0.7, b.d + 0.5]} radius={0.12} position={[0, b.h - 0.2, 0]} castShadow receiveShadow>
            <meshStandardMaterial color="#3a3c40" roughness={0.45} metalness={0.7} />
          </RoundedBox>
          <mesh position={[0, b.h * 0.46, b.d / 2 + 0.03]} receiveShadow>
            <planeGeometry args={[b.h * 0.86, b.h * 0.86]} />
            <meshStandardMaterial map={numbers[i]} transparent roughness={0.7} polygonOffset polygonOffsetFactor={-2} />
          </mesh>
        </group>
      ))}
      {/* Four hold-down arms gripping the base of the rocket. */}
      {[0.25, 0.75, 1.25, 1.75].map((t) => (
        <group key={t} rotation={[0, t * Math.PI, 0]} position={[0, TOP, 0]}>
          <mesh position={[0, 1.5, 7.4]} castShadow receiveShadow>
            <boxGeometry args={[1.8, 3, 3.2]} />
            <meshStandardMaterial color="#8f2f24" roughness={0.6} metalness={0.3} />
          </mesh>
          <mesh position={[0, 3.3, 6.2]} rotation={[0.5, 0, 0]} castShadow>
            <boxGeometry args={[1.2, 0.9, 3]} />
            <meshStandardMaterial color="#55585c" roughness={0.4} metalness={0.8} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

const STICKERS = [
  { url: "/request-for-winners/sticker-next-decade.webp", aspect: 4096 / 1636, turn: false, radius: 5.09, width: 6, y: 36 },
  { url: "/request-for-winners/sticker-passionseed.webp", aspect: 1, turn: true, radius: 3.35, width: 5.4, y: 88.2 },
];

function revealed(material: THREE.ShaderMaterial) {
  material.uniforms.uReveal.value = 1;
  return material;
}

function Rocket({ shadowOnly }: { shadowOnly: boolean }) {
  const { scene } = useGLTF(SATURN_URL);
  const root = useMemo(() => {
    const copy = scene.clone(true);
    copy.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = true;
      mesh.receiveShadow = !shadowOnly;
      const material = (mesh.material as THREE.MeshStandardMaterial).clone();
      addSurfaceDetail(material, surfaceFor(material.name), SURFACE);
      if (shadowOnly) {
        material.colorWrite = false;
        material.depthWrite = false;
      }
      mesh.material = material;
    });
    const size = new THREE.Box3().setFromObject(copy).getSize(new THREE.Vector3());
    if (size.z > size.y * 1.05) copy.rotation.x = -Math.PI / 2;
    return copy;
  }, [scene, shadowOnly]);
  const stickers = useMemo(
    () =>
      STICKERS.map((s) => {
        const art = logoSticker(s.url, s.aspect, s.turn, 2048);
        return { ...s, geometry: stickerGeometry(s.radius, 0.41, s.width, s.width / art.aspect), material: revealed(holoMaterial(art)) };
      }),
    [],
  );
  return (
    <group position={[0, TOP, 0]} rotation={[0, -0.66, 0]}>
      <primitive object={root} />
      {!shadowOnly && stickers.map((s) => <mesh key={s.url} geometry={s.geometry} material={s.material} position={[0, s.y, 0]} renderOrder={4} />)}
    </group>
  );
}

function Ground() {
  const tex = useMemo(() => {
    const t = concrete(733, true);
    for (const m of [t.map, t.bump]) {
      m.wrapS = m.wrapT = THREE.RepeatWrapping;
      m.repeat.set(14, 14);
    }
    return t;
  }, []);
  const fade = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 512;
    const ctx = c.getContext("2d")!;
    const g = ctx.createRadialGradient(256, 256, 0, 256, 256, 256);
    g.addColorStop(0, "#fff");
    g.addColorStop(0.55, "#fff");
    g.addColorStop(1, "#000");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 512);
    return new THREE.CanvasTexture(c);
  }, []);
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, GROUND_Y, 0]} receiveShadow>
      <circleGeometry args={[420, 96]} />
      <meshStandardMaterial map={tex.map} bumpMap={tex.bump} bumpScale={1.5} alphaMap={fade} transparent color="#a09a92" roughness={0.8} />
    </mesh>
  );
}

function StudioSky() {
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        toneMapped: false,
        uniforms: { uSun: { value: SUN_DIR } },
        vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `uniform vec3 uSun; varying vec3 vDir; void main(){ vec3 d = normalize(vDir);
          vec3 sky = mix(vec3(0.34, 0.2, 0.2), vec3(0.04, 0.07, 0.22), pow(max(d.y, 0.0), 0.45));
          sky += vec3(1.0, 0.66, 0.36) * 1.6 * pow(max(dot(d, uSun), 0.0), 5.0);
          vec3 ground = vec3(0.07, 0.06, 0.055);
          gl_FragColor = vec4(mix(ground, sky, smoothstep(-0.03, 0.03, d.y)), 1.0); }`,
      }),
    [],
  );
  return (
    <mesh material={material} scale={100}>
      <sphereGeometry args={[1, 48, 24]} />
    </mesh>
  );
}

const VOLUME_NOISE = /* glsl */ `
  float h3(vec3 p) { p = fract(p * vec3(443.897, 441.423, 437.195)); p += dot(p, p.yzx + 19.19); return fract((p.x + p.y) * p.z); }
  float n3(vec3 p) {
    vec3 i = floor(p); vec3 f = fract(p); f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z);
  }
  float base(vec3 p) { return 0.58 * n3(p) + 0.28 * n3(p * 2.1 + 4.1) + 0.14 * n3(p * 4.4 + 9.2); }
  float billow(vec3 p) { float v = 0.0; float a = 0.5; for (int i = 0; i < 4; i++) { v += a * abs(n3(p) * 2.0 - 1.0); p = p * 2.2 + 3.7; a *= 0.5; } return v; }
`;

/** A full-screen pass over the scene camera: flame, smoke or trail, each on transparent. */
const RAY_HEAD = /* glsl */ `
  precision highp float;
  uniform mat4 uProjInv;
  uniform mat4 uCamWorld;
  uniform vec3 uSun;
  uniform float uTopY;
  varying vec2 vUv;
  float h3(vec3 p);
  vec3 ray() { vec4 v = uProjInv * vec4(vUv * 2.0 - 1.0, 1.0, 1.0); return normalize(mat3(uCamWorld) * (v.xyz / v.w)); }
${VOLUME_NOISE}
  // Round lobes with deep creases between them: cauliflower smoke.
  float lobes(vec3 p) { float v = 0.0; float a = 0.56; for (int i = 0; i < 5; i++) { float n = abs(n3(p) * 2.0 - 1.0); v += a * (1.0 - n) * (1.0 - n); p = p * 2.1 + 3.7; a *= 0.46; } return v; }
`;

const SKY_FRAG = /* glsl */ `
  precision highp float;
  uniform mat4 uProjInv;
  uniform mat4 uCamWorld;
  uniform vec3 uSun;
  uniform sampler2D tPrev;
  varying vec2 vUv;
  const float RE = 6360e3;
  const float RA = 6420e3;
  const vec3 BR = vec3(5.8e-6, 13.5e-6, 33.1e-6);
  const float BM = 7e-6;
  // Ozone takes the green out of a low sun: without it the horizon goes olive.
  const vec3 BO = vec3(1.9e-6, 5.2e-6, 0.25e-6);
  float o3(float h) { return max(0.0, 1.0 - abs(h - 25000.0) / 15000.0); }

  vec2 shell(vec3 o, vec3 d, float r) {
    float b = dot(o, d);
    float c = dot(o, o) - r * r;
    float h = b * b - c;
    if (h < 0.0) return vec2(1.0, -1.0);
    h = sqrt(h);
    return vec2(-b - h, -b + h);
  }
  // Single scattering (Nishita): Rayleigh for the blue and the red horizon, Mie for the glow around the sun.
  vec3 air(vec3 d, float tMax) {
    vec3 o = vec3(0.0, RE + 40.0, 0.0);
    float t1 = min(shell(o, d, RA).y, tMax);
    float ds = t1 / 32.0;
    vec3 R = vec3(0.0);
    vec3 M = vec3(0.0);
    float odR = 0.0;
    float odM = 0.0;
    float odO = 0.0;
    for (int i = 0; i < 32; i++) {
      vec3 p = o + d * (float(i) + 0.5) * ds;
      float h = length(p) - RE;
      float hr = exp(-h / 8000.0) * ds;
      float hm = exp(-h / 1200.0) * ds;
      odR += hr;
      odM += hm;
      odO += o3(h) * ds;
      float tl = shell(p, uSun, RA).y / 12.0;
      float lR = 0.0;
      float lM = 0.0;
      float lO = 0.0;
      for (int j = 0; j < 12; j++) {
        float hl = max(length(p + uSun * (float(j) + 0.5) * tl) - RE, 0.0);
        lR += exp(-hl / 8000.0) * tl;
        lM += exp(-hl / 1200.0) * tl;
        lO += o3(hl) * tl;
      }
      vec3 tr = exp(-(BR * (odR + lR) + BM * 1.1 * (odM + lM) + BO * (odO + lO)));
      R += tr * hr;
      M += tr * hm;
    }
    float mu = dot(d, uSun);
    float pr = 0.0597 * (1.0 + mu * mu);
    float g = 0.76;
    float pm = 0.1194 * (1.0 - g * g) * (1.0 + mu * mu) / ((2.0 + g * g) * pow(1.0 + g * g - 2.0 * g * mu, 1.5));
    vec3 c = 22.0 * (R * BR * pr + M * BM * pm);
    // Multiple scattering fills the shadows of the low sun with blue.
    return c + vec3(0.012, 0.02, 0.06) * exp(-max(d.y, 0.0) * 0.9) + vec3(0.07, 0.028, 0.016) * exp(-max(d.y, 0.0) * 9.0);
  }
  float h3(vec3 p) { p = fract(p * vec3(443.897, 441.423, 437.195)); p += dot(p, p.yzx + 19.19); return fract((p.x + p.y) * p.z); }
  float n3(vec3 p) {
    vec3 i = floor(p); vec3 f = fract(p); f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z);
  }
  float base(vec3 p) { return 0.58 * n3(p) + 0.28 * n3(p * 2.1 + 4.1) + 0.14 * n3(p * 4.4 + 9.2); }
  float billow(vec3 p) { float v = 0.0; float a = 0.5; for (int i = 0; i < 4; i++) { v += a * abs(n3(p) * 2.0 - 1.0); p = p * 2.2 + 3.7; a *= 0.5; } return v; }
  const float LO = 1300.0;
  const float HI = 3400.0;
  float density(vec3 p, bool fine) {
    float hn = (p.y - LO) / (HI - LO);
    if (hn < 0.0 || hn > 1.0) return 0.0;
    float shape = base(vec3(p.x / 3100.0 + 2.6, p.y / 2100.0, p.z / 3600.0 + 1.2));
    float grad = smoothstep(0.0, 0.07, hn) * (1.0 - smoothstep(0.25, 1.0, hn) * 0.9);
    float d = shape * grad - 0.5;
    if (d <= 0.0) return 0.0;
    if (fine) d -= billow(p / 540.0) * 0.26 * (0.4 + hn);
    return clamp(d * 7.0, 0.0, 1.0);
  }
  vec4 clouds(vec3 d, vec3 sunCol, vec3 amb) {
    if (d.y < 0.012) return vec4(0.0);
    float t0 = LO / d.y;
    float t1 = min(HI / d.y, 60000.0);
    if (t0 > 60000.0) return vec4(0.0);
    float dt = (t1 - t0) / 90.0;
    float j = h3(vec3(gl_FragCoord.xy, 1.0));
    vec3 acc = vec3(0.0);
    float T = 1.0;
    float mu = dot(d, uSun);
    float hg = 0.55 / pow(1.36 - 1.2 * mu, 1.5) + 0.32;
    for (int i = 0; i < 90; i++) {
      float t = t0 + (float(i) + j) * dt;
      vec3 p = d * t;
      float den = density(p, true);
      if (den < 0.004) continue;
      float tau = 0.0;
      for (int k = 0; k < 6; k++) tau += density(p + uSun * (float(k) + 0.6) * 190.0, k < 3) * 190.0;
      float lit = exp(-tau * 0.0042) * (1.0 - 0.5 * exp(-den * 5.0)) + 0.12 * exp(-tau * 0.0009);
      float hn = (p.y - LO) / (HI - LO);
      vec3 c = sunCol * lit * hg * 1.5 + amb * (0.5 + 0.9 * hn);
      float a = 1.0 - exp(-den * dt * 0.006);
      acc += T * a * c;
      T *= 1.0 - a;
      if (T < 0.02) break;
    }
    float far = exp(-t0 / 26000.0);
    return vec4(acc * far, (1.0 - T) * far);
  }
  void main() {
    vec4 v = uProjInv * vec4(vUv * 2.0 - 1.0, 1.0, 1.0);
    vec3 d = normalize(mat3(uCamWorld) * (v.xyz / v.w));
    vec3 col;
    if (d.y < 0.0) {
      float t = 6.0 / max(-d.y, 1e-4);
      col = mix(vec3(0.02, 0.019, 0.02), air(vec3(d.x, 0.002, d.z), 1e9), 1.0 - exp(-t / 9000.0));
    } else {
      col = air(normalize(vec3(d.x, max(d.y, 0.002), d.z)), 1e9);
      vec4 c = clouds(d, uCloudSun, uCloudAmb);
      col = col * (1.0 - c.a) + c.rgb;
    }
    gl_FragColor = vec4(col * uExposure, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`.replace("varying vec2 vUv;", "varying vec2 vUv;\n  uniform float uExposure;\n  uniform vec3 uCloudSun;\n  uniform vec3 uCloudAmb;");

/** F-1 exhaust: five plumes merging into one white-hot column with an orange, turbulent skin. */
const FLAME_FRAG = /* glsl */ `
  ${RAY_HEAD}
  float heat(vec3 p) {
    float y = uTopY + 2.0 - p.y;
    if (y < 0.0 || y > 120.0) return 0.0;
    float wob = (n3(vec3(p.xz * 0.12, y * 0.05)) - 0.5) * y * 0.06;
    float r = length(p.xz + wob);
    float R = 4.6 + 2.2 * smoothstep(0.0, 14.0, y) + y * 0.05;
    float turb = billow(vec3(p.x * 0.16, y * 0.075, p.z * 0.16));
    float edge = r / (R * (0.82 + 0.5 * turb));
    return (1.0 - smoothstep(0.35, 1.0, edge)) * (1.0 - smoothstep(38.0, 112.0, y + turb * 44.0));
  }
  void main() {
    vec3 d = ray();
    vec3 o = uCamWorld[3].xyz;
    float near = length(o.xz);
    vec3 acc = vec3(0.0);
    float T = 1.0;
    for (int i = 0; i < 120; i++) {
      vec3 p = o + d * (near - 18.0 + 36.0 * float(i) / 120.0);
      float h = heat(p);
      if (h < 0.003) continue;
      float y = (uTopY + 2.0 - p.y) / 110.0;
      vec3 c = mix(vec3(1.0, 0.3, 0.06), vec3(1.0, 0.62, 0.2), smoothstep(0.1, 0.5, h));
      c = mix(c, vec3(1.0, 0.93, 0.78), smoothstep(0.45, 0.85, h * (1.15 - y)));
      float a = 1.0 - exp(-h * 0.5);
      acc += T * a * c * (1.0 + 0.7 * h);
      T *= 1.0 - a;
    }
    float a = 1.0 - T;
    gl_FragColor = vec4(min(acc / max(a, 1e-3), vec3(1.0)), a);
    #include <colorspace_fragment>
  }
`;

/** The ground cloud: steam and exhaust rolling off the podium, lit by the low sun and by the flame inside. */
const SMOKE_FRAG = /* glsl */ `
  ${RAY_HEAD}
  float dens(vec3 p, bool fine) {
    float g = p.y - ${GROUND_Y.toFixed(1)};
    if (g < 0.0 || g > 60.0) return 0.0;
    vec3 q = vec3(p.x, 0.0, p.z * 1.2);
    float r = length(q);
    // Low in the middle (the flame holds it open), piling up into a rolling ring further out.
    float top = 12.0 + 34.0 * exp(-pow((r - 48.0) / 24.0, 2.0)) + 16.0 * exp(-pow((r - 92.0) / 24.0, 2.0));
    top *= 0.6 + 0.9 * n3(vec3(p.xz / 26.0, 3.3));
    float body = 1.0 - smoothstep(top * 0.3, top * 1.15, g);
    body *= 1.0 - smoothstep(96.0, 128.0, r + 26.0 * n3(vec3(p.xz / 22.0, 8.0)));
    float d = body * 1.12 - 1.05 * lobes(p / 21.0 + 1.7);
    return clamp(d * 3.2, 0.0, 1.0);
  }
  void main() {
    vec3 d = ray();
    vec3 o = uCamWorld[3].xyz;
    float mid = length(o.xz);
    vec3 acc = vec3(0.0);
    float T = 1.0;
    float j = h3(vec3(gl_FragCoord.xy, 2.0));
    for (int i = 0; i < 130; i++) {
      vec3 p = o + d * (mid - 132.0 + 264.0 * (float(i) + j) / 130.0);
      float den = dens(p, true);
      if (den < 0.004) continue;
      float tau = 0.0;
      for (int k = 0; k < 6; k++) tau += dens(p + normalize(uSun + vec3(0.0, 0.25, 0.0)) * (float(k) + 0.6) * 5.0, k < 3) * 5.0;
      vec3 c = vec3(1.0, 0.64, 0.42) * 1.0 * exp(-tau * 0.2) + vec3(0.15, 0.14, 0.25) * (0.45 + 0.018 * (p.y + 8.0));
      c += vec3(1.0, 0.42, 0.12) * 1.5 * exp(-length(vec3(p.x, (p.y - uTopY) * 0.8, p.z)) / 15.0);
      float a = 1.0 - exp(-den * 0.32);
      acc += T * a * c;
      T *= 1.0 - a;
      if (T < 0.01) break;
    }
    float a = 1.0 - T;
    gl_FragColor = vec4(min(acc / max(a, 1e-3), vec3(1.0)), a);
    #include <colorspace_fragment>
  }
`;

/** The trail the rocket left: a twisting column, dark near the ground, still in sunlight high up. */
const TRAIL_FRAG = /* glsl */ `
  ${RAY_HEAD}
  vec2 path(float y) { float t = max(y, 0.0) / 1500.0; return vec2(230.0 * t * t * 3.0 + 20.0 * sin(y / 95.0) * t, -420.0 * t * t * 2.0); }
  float dens(vec3 p, bool fine) {
    float y = p.y - uTopY;
    if (y < 0.0) return 0.0;
    float R = 4.0 + y * 0.085;
    vec2 off = p.xz - path(y);
    float r = length(off) / R;
    if (r > 1.7) return 0.0;
    float d = 1.06 - r - 0.62 * lobes(vec3(off.x / R * 1.15, y * 0.09 + 3.0 * log(1.0 + y * 0.02), off.y / R * 1.15) + 4.0);
    return clamp(d * 2.4, 0.0, 1.0);
  }
  void main() {
    vec3 d = ray();
    vec3 o = uCamWorld[3].xyz;
    float mid = length(o.xz);
    vec3 acc = vec3(0.0);
    float T = 1.0;
    float j = h3(vec3(gl_FragCoord.xy, 5.0));
    // Follow the column: march a slab around the depth where this ray meets it.
    float t = mid;
    for (int k = 0; k < 8; k++) { vec3 p = o + d * t; t += (path(p.y - uTopY).y - p.z) / min(d.z, -0.2); }
    float y0 = max((o + d * t).y - uTopY, 0.0);
    float span = (4.0 + y0 * 0.085) * 3.6;
    for (int i = 0; i < 110; i++) {
      vec3 p = o + d * (t - span * 0.5 + span * (float(i) + j) / 110.0);
      float den = dens(p, true);
      if (den < 0.004) continue;
      float R = 4.0 + (p.y - uTopY) * 0.085;
      float tau = 0.0;
      vec3 L = normalize(vec3(-0.75, 0.15, -0.35));
      for (int k = 0; k < 5; k++) tau += dens(p + L * (float(k) + 0.6) * R * 0.22, k < 2);
      float sunlit = smoothstep(10.0, 260.0, p.y);
      vec3 c = mix(vec3(0.2, 0.15, 0.2) * (0.35 + 0.65 * exp(-tau * 0.7)), vec3(1.0, 0.5, 0.36) * 1.25, sunlit * exp(-tau * 0.9)) + vec3(0.035, 0.025, 0.04);
      float a = 1.0 - exp(-den * span / R * 0.22);
      acc += T * a * c;
      T *= 1.0 - a;
      if (T < 0.01) break;
    }
    float a = (1.0 - T) * 0.94;
    gl_FragColor = vec4(min(acc / max(1.0 - T, 1e-3), vec3(1.0)), a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

function RayPass({ fragment, order }: { fragment: string; order: number }) {
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        depthWrite: false,
        depthTest: order < 0,
        transparent: true,
        uniforms: {
          uProjInv: { value: new THREE.Matrix4() },
          uCamWorld: { value: new THREE.Matrix4() },
          uSun: { value: SUN_DIR },
          uTopY: { value: TOP },
        },
        vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.9998, 1.0); }`,
        fragmentShader: fragment,
      }),
    [fragment, order],
  );
  useFrame(({ camera }) => {
    const cam = camera as THREE.PerspectiveCamera;
    cam.updateMatrixWorld();
    material.uniforms.uProjInv.value.copy(cam.projectionMatrixInverse);
    material.uniforms.uCamWorld.value.copy(cam.matrixWorld);
  }, -1);
  return (
    <mesh material={material} frustumCulled={false} renderOrder={order}>
      <planeGeometry args={[2, 2]} />
    </mesh>
  );
}

/** The evening sky, ray-marched at full quality: one frame is all a still needs. */
function GoldenSky() {
  const mesh = useRef<THREE.Mesh>(null);
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        depthWrite: false,
        depthTest: true,
        uniforms: {
          uProjInv: { value: new THREE.Matrix4() },
          uCamWorld: { value: new THREE.Matrix4() },
          uSun: { value: SUN_DIR },
          uCloudSun: { value: IS_AFTER ? new THREE.Vector3(0.16, 0.05, 0.035) : new THREE.Vector3(1.0, 0.46, 0.22) },
          uCloudAmb: { value: IS_AFTER ? new THREE.Vector3(0.022, 0.024, 0.06) : new THREE.Vector3(0.06, 0.07, 0.17) },
          uExposure: { value: IS_AFTER ? 1.7 : 0.95 },
        },
        vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.9999, 1.0); }`,
        fragmentShader: SKY_FRAG.replace("uniform sampler2D tPrev;", ""),
      }),
    [],
  );
  useFrame(({ camera }) => {
    const cam = camera as THREE.PerspectiveCamera;
    cam.updateMatrixWorld();
    material.uniforms.uProjInv.value.copy(cam.projectionMatrixInverse);
    material.uniforms.uCamWorld.value.copy(cam.matrixWorld);
  }, -1);
  return (
    <mesh ref={mesh} material={material} frustumCulled={false} renderOrder={-20}>
      <planeGeometry args={[2, 2]} />
    </mesh>
  );
}

/** Draws a frame when asked: the models and stickers load, then the picture stands still. */
function Stills() {
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    const at = [400, 1500, 3000, 5000].map((ms) => window.setTimeout(() => invalidate(), ms));
    return () => at.forEach(clearTimeout);
  }, [invalidate]);
  return null;
}

function Rig({ shot }: { shot: Shot }) {
  const aim = useMemo(() => new THREE.Vector3(...shot.aim), [shot]);
  useFrame(({ camera, size }) => {
    const cam = camera as THREE.PerspectiveCamera;
    cam.fov = shot.fov;
    cam.position.set(...shot.pos);
    cam.lookAt(aim);
    cam.setViewOffset(size.width, size.height, shot.shift[0] * size.width, shot.shift[1] * size.height, size.width, size.height);
    cam.updateProjectionMatrix();
  }, -2);
  return null;
}

function Sun() {
  const target = useMemo(() => new THREE.Object3D(), []);
  const light = useRef<THREE.DirectionalLight>(null);
  useEffect(() => {
    light.current?.position.copy(SUN_DIR).multiplyScalar(600);
  }, []);
  return (
    <>
      <primitive object={target} position={[0, 40, 0]} />
      <directionalLight
        ref={light}
        target={target}
        castShadow
        intensity={SUN_POWER}
        color={SUN_COLOR}
        shadow-mapSize={[4096, 4096]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.08}
        shadow-camera-left={-150}
        shadow-camera-right={150}
        shadow-camera-top={150}
        shadow-camera-bottom={-150}
        shadow-camera-near={10}
        shadow-camera-far={1400}
      />
    </>
  );
}

export function HeroStudio() {
  const [query, setQuery] = useState<URLSearchParams | null>(null);
  useEffect(() => setQuery(new URLSearchParams(window.location.search)), []);
  if (!query) return null;
  const layer = query.get("layer") ?? "all";
  const after = layer === "after";
  const shot = (after ? AFTER : SHOTS)[query.get("shot") === "tall" ? "tall" : "wide"];
  const has = (name: string) => layer === "all" || layer === name || (after && (name === "sky" || name === "podium"));
  return (
    <div className="fixed inset-0 z-[100]" style={{ background: "transparent" }}>
      <style>{`html,body{background:transparent!important}nextjs-portal{display:none}`}</style>
      <Canvas frameloop="demand" dpr={1} shadows="soft" gl={{ alpha: true, antialias: true, preserveDrawingBuffer: true }} camera={{ near: 1, far: 120000 }}>
        <Stills />
        <Rig shot={shot} />
        <Environment frames={1} resolution={256}>
          <StudioSky />
        </Environment>
        <Sun />
        {after && <directionalLight position={[-120, 90, 200]} intensity={0.55} color="#c9a7b8" />}
        {has("sky") && <GoldenSky />}
        {after && <RayPass fragment={TRAIL_FRAG} order={-10} />}
        {layer === "flame" && <RayPass fragment={FLAME_FRAG} order={10} />}
        {layer === "smoke" && <RayPass fragment={SMOKE_FRAG} order={10} />}
        {has("podium") && (
          <>
            <Ground />
            <Podium />
          </>
        )}
        {(has("rocket") || layer === "podium") && <Rocket shadowOnly={layer === "podium"} />}
      </Canvas>
    </div>
  );
}
