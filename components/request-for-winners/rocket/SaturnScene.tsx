import { useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type Ref } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, PerformanceMonitor, useGLTF } from "@react-three/drei";
import * as THREE from "three";
import type { MotionValue } from "framer-motion";

import { cameraAt, flightPos, flightVel, key as fkey, LIFTOFF, releasedMatrix, vehicleMatrix, wobble } from "./flightRig";
import { holoMaterial, logoSticker, stickerGeometry } from "./holoStickers";
import { ATM, ATM_GLSL, descentScale, HALF_FLOAT_OK, sceneScale, SUN_COLOR, SUN_DIR, SUN_INTENSITY, VIEW } from "./atmosphere";
import { canvasScaleAt, stageAt } from "./sceneRects";
import { PSEED_SHEET_FRAMES, pseedOutfitGrid, pseedOutfitPalette, type PSeedOutfitId } from "./pseedOutfits";
import { addSurfaceDetail, surfaceFor, trussDepthMaterial, type SurfaceUniforms } from "./surfaceDetail";
import { Sky } from "./Sky";

/**
 * The Saturn V launch in 3D, flown by scroll. Models are built with Sculta
 * (./saturn-v.sculta, ./pad.sculta) and exported to public/request-for-winners.
 * The flight path, staging physics and the camera's shot list live in
 * ./flightRig.ts as pure functions of scroll progress; this file draws them:
 * the stack in five groups (stage1, interstage, stage2, upper, tower), the
 * exhaust, the separation flash, the holo logo stickers, the pad and the
 * P'Seed crew.
 */

export const SATURN_URL = "/request-for-winners/saturn-v.glb";
/** The pad: mobile launcher platform and the red launch umbilical tower (./pad.sculta). */
export const PAD_URL = "/request-for-winners/pad.glb";

const ease = (t: number) => t * t * (3 - 2 * t);

/** A phone-sized screen (decided once, on load): cheaper shadows, environment and resolution. */
const PHONE = typeof window !== "undefined" && Math.min(window.innerWidth, window.innerHeight) < 600;

/** Vertical extent of each group (metres): its centre is where it tumbles about. */
const SPAN = {
  stage1: [0, 42.1],
  interstage: [42.1, 47.6],
  stage2: [44.4, 78.1],
  upper: [74.9, 112.6],
  tower: [112.4, 123.9],
} as const;
type Group = keyof typeof SPAN;
const mid = (g: Group) => (SPAN[g][0] + SPAN[g][1]) / 2;
/** Hull radius at the top of each group, where the crane's slings attach. */
const RADIUS: Record<Group, number> = { stage1: 5.1, interstage: 5.1, stage2: 5.1, upper: 3.3, tower: 1.2 };
/** Where the swing arms hinge on the tower (pad.sculta: 14.6 m arms centred at x -12.6). */
const ARM_HINGE_X = -19.9;
const craneMaterial = new THREE.MeshStandardMaterial({ color: "#2a2b2d", roughness: 0.5, metalness: 0.7 });

/* ------------------------------ exhaust ------------------------------ */

const PLUME_VERT = /* glsl */ `
  uniform float uWiden;
  varying float vT;
  varying float vEdge;
  varying float vA;
  void main() {
    vec3 p = position;
    vT = clamp(-p.y, 0.0, 1.0);
    vA = atan(p.z, p.x);
    p.xz *= mix(1.0, uWiden, vT);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    vec3 n = normalize(normalMatrix * normal);
    vEdge = abs(dot(n, normalize(-mv.xyz)));
    gl_Position = projectionMatrix * mv;
  }
`;

const PLUME_FRAG = /* glsl */ `
  uniform vec3 uCore;
  uniform vec3 uMid;
  uniform vec3 uTail;
  uniform float uOpacity;
  uniform float uTime;
  uniform float uFalloff;
  varying float vT;
  varying float vEdge;
  varying float vA;
  float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float noise(vec2 p) {
    vec2 i = floor(p); vec2 f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
  }
  void main() {
    vec3 col = mix(uCore, uMid, smoothstep(0.0, 0.32, vT));
    col = mix(col, uTail, smoothstep(0.32, 1.0, vT));
    // Turbulence streaming down the plume: two octaves of noise scrolled with time.
    vec2 q = vec2(vA * 3.0, vT * 9.0 - uTime * 14.0);
    float n = 0.65 * noise(q) + 0.35 * noise(q * 2.3 + 7.0);
    float a = pow(1.0 - vT, uFalloff) * pow(vEdge, 1.3) * (0.62 + 0.7 * n);
    col *= 0.85 + 0.3 * n;
    gl_FragColor = vec4(col, a * uOpacity);
  }
`;

type PlumeLook = { core: string; mid: string; tail: string; falloff: number };
const F1_OUTER: PlumeLook = { core: "#fff1cf", mid: "#ff9a3c", tail: "#b8402a", falloff: 1.1 };
const F1_CORE: PlumeLook = { core: "#ffffff", mid: "#fff2c6", tail: "#ffb347", falloff: 1.8 };
const J2_OUTER: PlumeLook = { core: "#eaf3ff", mid: "#b7d3ff", tail: "#8fb6ff", falloff: 1.5 };
const J2_CORE: PlumeLook = { core: "#ffffff", mid: "#e2efff", tail: "#c9ddff", falloff: 2.4 };

type PlumeHandle = { set: (on: number, widen: number, time: number, stretch?: number) => void };

/** A unit cylinder hanging down from y=0 to y=-1, open at both ends. */
function usePlumeGeometry() {
  return useMemo(() => new THREE.CylinderGeometry(1, 1, 1, 40, 12, true).translate(0, -0.5, 0), []);
}

function plumeMaterial(look: PlumeLook) {
  return new THREE.ShaderMaterial({
    vertexShader: PLUME_VERT,
    fragmentShader: PLUME_FRAG,
    uniforms: {
      uCore: { value: new THREE.Color(look.core) },
      uMid: { value: new THREE.Color(look.mid) },
      uTail: { value: new THREE.Color(look.tail) },
      uOpacity: { value: 0 },
      uTime: { value: 0 },
      uWiden: { value: 1 },
      uFalloff: { value: look.falloff },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

/** An exhaust plume: a wide outer flame, a hot inner core, and (for the F-1) the dark turbine-exhaust collar at the bells. */
function Plume({
  y,
  radius,
  length,
  outer,
  core,
  collar,
  plumeRef,
}: {
  y: number;
  radius: number;
  length: number;
  outer: PlumeLook;
  core: PlumeLook;
  collar?: boolean;
  plumeRef: Ref<PlumeHandle>;
}) {
  const geometry = usePlumeGeometry();
  const outerMat = useMemo(() => plumeMaterial(outer), [outer]);
  const coreMat = useMemo(() => plumeMaterial(core), [core]);
  const collarMat = useMemo(
    () => new THREE.MeshBasicMaterial({ color: "#2a1d14", transparent: true, opacity: 0, depthWrite: false }),
    [],
  );
  const group = useRef<THREE.Group>(null);

  useImperativeHandle(
    plumeRef,
    () => ({
      set(on, widen, time, stretch = 1) {
        if (!group.current) return;
        group.current.visible = on > 0.001;
        group.current.scale.y = (0.15 + 0.85 * on) * stretch;
        for (const m of [outerMat, coreMat]) {
          m.uniforms.uOpacity.value = on;
          m.uniforms.uTime.value = time;
          m.uniforms.uWiden.value = widen;
        }
        collarMat.opacity = 0.85 * on;
      },
    }),
    [outerMat, coreMat, collarMat],
  );

  return (
    <group ref={group} position={[0, y, 0]} visible={false}>
      <mesh geometry={geometry} material={outerMat} scale={[radius, length, radius]} renderOrder={2} />
      <mesh geometry={geometry} material={coreMat} scale={[radius * 0.55, length * 0.55, radius * 0.55]} renderOrder={3} />
      {collar && <mesh geometry={geometry} material={collarMat} scale={[radius * 1.02, length * 0.06, radius * 1.02]} renderOrder={1} />}
    </group>
  );
}

/** The flash where stage 2's ullage motors and ignition meet the interstage: a ring that travels rearward and fades. */
function useRingMaterial() {
  return useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: /* glsl */ `
          varying vec2 vP;
          void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
        `,
        fragmentShader: /* glsl */ `
          uniform float uOpacity;
          varying vec2 vP;
          void main() {
            float r = length(vP);
            float rim = smoothstep(5.2, 6.4, r) * (1.0 - smoothstep(6.4, 9.0, r));
            vec3 col = mix(vec3(1.0, 0.86, 0.55), vec3(1.0, 0.45, 0.18), smoothstep(6.0, 8.6, r));
            gl_FragColor = vec4(col, rim * uOpacity);
          }
        `,
        uniforms: { uOpacity: { value: 0 } },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      }),
    [],
  );
}


/* ------------------------------ ground and smoke ------------------------------ */

/**
 * The ground under the pad: the same terrain the sky draws (./atmosphere.ts),
 * on a real mesh so it takes the sun's shadows and the sky light. It fades
 * out at its edge into the sky's ground, and hands over to it as the camera climbs.
 */
function useGroundMaterial() {
  return useMemo(() => {
    const material = new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0, transparent: true });
    material.customProgramCacheKey = () => "rfw-ground";
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, ATM);
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vW;")
        .replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\nvW = (modelMatrix * vec4(transformed, 1.0)).xyz;");
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", `#include <common>\nvarying vec3 vW;\n${ATM_GLSL}`)
        .replace(
          "#include <color_fragment>",
          "#include <color_fragment>\nvec4 ter = a_terrain(vW.xz * uK, length(fwidth(vW.xz)) * uK);\ndiffuseColor.rgb = ter.rgb;",
        )
        .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.06, ter.a);")
        .replace(
          "#include <opaque_fragment>",
          `vec3 toFrag = vW - cameraPosition;
          float fragDist = length(toFrag);
          outgoingLight = a_air(outgoingLight, fragDist * uK, toFrag / fragDist);
          diffuseColor.a *= 1.0 - smoothstep(1200.0, 1900.0, length(vW.xz) * uK);
          #include <opaque_fragment>`,
        );
    };
    return material;
  }, []);
}

/** Soft contact shadow under each crew member (sprites cast none of their own). */
function useBlobTexture() {
  return useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const ctx = c.getContext("2d")!;
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, "rgba(0,0,0,0.55)");
    g.addColorStop(0.55, "rgba(0,0,0,0.25)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  }, []);
}

/** The sky light baked into an environment map once: blue above, the lit scrub below. */
function EnvSky() {
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        toneMapped: false,
        uniforms: { uSun: { value: SUN_DIR } },
        vertexShader: /* glsl */ `
          varying vec3 vDir;
          void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
        `,
        fragmentShader: /* glsl */ `
          uniform vec3 uSun;
          varying vec3 vDir;
          void main() {
            vec3 d = normalize(vDir);
            vec3 sky = mix(vec3(0.42, 0.57, 0.82), vec3(0.05, 0.14, 0.5), pow(max(d.y, 0.0), 0.5));
            sky += vec3(1.0, 0.93, 0.83) * 0.5 * pow(max(dot(d, uSun), 0.0), 6.0);
            vec3 ground = vec3(0.035, 0.04, 0.028);
            gl_FragColor = vec4(mix(ground, sky, smoothstep(-0.03, 0.03, d.y)), 1.0);
          }
        `,
      }),
    [],
  );
  return (
    <mesh material={material} scale={100}>
      <sphereGeometry args={[1, 48, 24]} />
    </mesh>
  );
}

/** A soft puff, drawn once on a canvas, for the pad's steam and exhaust cloud. */
function usePuffTexture() {
  return useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const ctx = c.getContext("2d")!;
    // Lumps: overlapping soft blobs.
    for (let i = 0; i < 22; i++) {
      const r = (i % 4) / 3;
      const x = 64 + Math.cos(i * 2.4) * 24 * r;
      const y = 64 + Math.sin(i * 2.4) * 20 * r;
      const g = ctx.createRadialGradient(x, y, 0, x, y, 34 - (i % 5) * 4);
      g.addColorStop(0, "rgba(255,255,255,0.3)");
      g.addColorStop(0.6, "rgba(255,255,255,0.14)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 128, 128);
    }
    // Sunlit on top, its own shadow underneath (refs: Apollo 11 and Starship lift-off clouds).
    ctx.globalCompositeOperation = "source-atop";
    const shade = ctx.createLinearGradient(0, 20, 0, 112);
    shade.addColorStop(0, "#ffffff");
    shade.addColorStop(0.55, "#d9dce1");
    shade.addColorStop(1, "#7d7f86");
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);
}

const PUFFS = Array.from({ length: PHONE ? 64 : 110 }, (_, i) => {
  // Most of the steam leaves sideways along the flame trench (x), some rolls out all round.
  const trench = i % 3 !== 0;
  const side = i % 2 === 0 ? 0 : Math.PI;
  const angle = trench ? side + ((i * 0.618) % 1 - 0.5) * 0.7 : (i * 2.399) % (Math.PI * 2);
  return { angle, delay: (i % 11) * 0.005, reach: 90 + ((i * 37) % 220), rise: 4 + ((i * 13) % 70), grow: 50 + ((i * 7) % 110) };
});

function PadSmoke({ progress }: { progress: MotionValue<number> }) {
  const texture = usePuffTexture();
  const refs = useRef<(THREE.Sprite | null)[]>([]);
  useFrame(() => {
    const p = progress.get();
    PUFFS.forEach((puff, i) => {
      const sprite = refs.current[i];
      if (!sprite) return;
      const life = THREE.MathUtils.clamp((p - 0.185 - puff.delay) / 0.12, 0, 1);
      sprite.visible = life > 0 && life < 1;
      if (!sprite.visible) return;
      const out = Math.pow(life, 0.6);
      sprite.position.set(Math.cos(puff.angle) * puff.reach * out, -4 + puff.rise * life, Math.sin(puff.angle) * puff.reach * out * 0.8);
      const size = 14 + puff.grow * out;
      sprite.scale.set(size, size, 1);
      const material = sprite.material as THREE.SpriteMaterial;
      material.opacity = Math.min(1, life * 8) * Math.pow(1 - life, 1.1) * 0.95;
      // Lit orange from inside while the engines burn close by; cooling to white as it rolls out.
      const glow = (1 - THREE.MathUtils.smoothstep(out, 0.1, 0.55)) * (1 - THREE.MathUtils.smoothstep(p, 0.235, 0.27));
      material.color.setRGB(1, 0.93 - 0.33 * glow, 0.88 - 0.6 * glow);
    });
  });
  return (
    <>
      {PUFFS.map((_, i) => (
        <sprite
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          visible={false}
        >
          <spriteMaterial map={texture} transparent depthWrite={false} opacity={0} />
        </sprite>
      ))}
    </>
  );
}

/**
 * The exhaust trail (ref: SpaceX IFT-5 ascent): one continuous, lumpy column
 * of smoke along the flight path behind the engines. A fixed tube is built
 * once along the path; the shader shows only what the rocket has already
 * flown through, swells each ring with its age, drifts it downwind, lights
 * it from the sun side and warms it right behind the flame. It thins out
 * as the air does.
 */
const TRAIL_END = 0.5;
const TRAIL_RINGS = 360;
const TRAIL_SIDES = 18;

function useTrailGeometry() {
  return useMemo(() => {
    const centre: number[] = [];
    const dir: number[] = [];
    const arc: number[] = [];
    const index: number[] = [];
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    let s = 0;
    for (let i = 0; i <= TRAIL_RINGS; i++) {
      const q = LIFTOFF + ((TRAIL_END - LIFTOFF) * Math.pow(i / TRAIL_RINGS, 1.6));
      flightPos(q, b);
      if (i > 0) s += a.distanceTo(b);
      const t = flightVel(Math.max(q, LIFTOFF + 0.001)).normalize();
      // The path lies in the X-Y plane: one side axis is Z, the other is in-plane.
      const n = new THREE.Vector3(-t.y, t.x, 0);
      for (let j = 0; j < TRAIL_SIDES; j++) {
        const th = (j / TRAIL_SIDES) * Math.PI * 2;
        centre.push(b.x, b.y, b.z);
        dir.push(n.x * Math.cos(th), n.y * Math.cos(th), Math.sin(th));
        arc.push(s);
      }
      a.copy(b);
    }
    for (let i = 0; i < TRAIL_RINGS; i++) {
      for (let j = 0; j < TRAIL_SIDES; j++) {
        const k = i * TRAIL_SIDES + j;
        const k2 = i * TRAIL_SIDES + ((j + 1) % TRAIL_SIDES);
        index.push(k, k + TRAIL_SIDES, k2, k2, k + TRAIL_SIDES, k2 + TRAIL_SIDES);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(centre, 3));
    g.setAttribute("aDir", new THREE.Float32BufferAttribute(dir, 3));
    g.setAttribute("aArc", new THREE.Float32BufferAttribute(arc, 1));
    g.setIndex(index);
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 1e6);
    return g;
  }, []);
}

function ExhaustTrail({ progress }: { progress: MotionValue<number> }) {
  const geometry = useTrailGeometry();
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uTravelled: { value: 0 },
          uTime: { value: 0 },
          uSun: { value: SUN_DIR },
          uAir: { value: 1 },
        },
        vertexShader: /* glsl */ `
          attribute vec3 aDir;
          attribute float aArc;
          uniform float uTravelled;
          uniform vec3 uSun;
          varying float vAge;
          varying float vBack;
          varying float vSun;
          varying float vEdge;
          varying vec2 vQ;
          void main() {
            float back = uTravelled - aArc;
            vBack = back;
            float age = clamp(back / 1800.0, 0.0, 1.0);
            vAge = age;
            // Lumpy: the radius breathes along the column.
            float lump = 0.82 + 0.3 * sin(aArc * 0.045) * sin(aArc * 0.017 + 1.3);
            float r = (5.5 + 60.0 * pow(age, 0.6)) * lump;
            vec3 p = position + aDir * r;
            p.z += 30.0 * age;
            p.x += sin(aArc * 0.0045) * 18.0 * age;
            vSun = dot(aDir, uSun);
            vec4 mv = modelViewMatrix * vec4(p, 1.0);
            vEdge = abs(dot(normalize(mat3(modelViewMatrix) * aDir), normalize(-mv.xyz)));
            vQ = vec2(atan(aDir.z, length(aDir.xy)) * 2.0, aArc * 0.03);
            gl_Position = projectionMatrix * mv;
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uTime;
          uniform float uAir;
          varying float vAge;
          varying float vBack;
          varying float vSun;
          varying float vEdge;
          varying vec2 vQ;
          float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
          float noise(vec2 p) {
            vec2 i = floor(p); vec2 f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
            return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
          }
          void main() {
            if (vBack < 4.0) discard;
            float n = 0.55 * noise(vQ * vec2(3.0, 1.0) + vec2(0.0, uTime * 0.05)) + 0.3 * noise(vQ * vec2(7.0, 2.6) + 3.0) + 0.15 * noise(vQ * 15.0);
            // Densest through the middle of the column, soft at its edges.
            float body = pow(vEdge, 0.9);
            float a = body * smoothstep(0.25, 0.65, n + 0.15 * (1.0 - vAge)) * (0.95 - 0.45 * vAge) * smoothstep(4.0, 30.0, vBack) * uAir;
            // Sunlit side bright, the far side in its own shade; warm right behind the flame.
            vec3 col = mix(vec3(0.58, 0.62, 0.7), vec3(1.0, 0.98, 0.95), 0.5 + 0.5 * vSun);
            col = mix(vec3(1.0, 0.78, 0.55), col, smoothstep(10.0, 120.0, vBack));
            gl_FragColor = vec4(col, a);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    [],
  );
  const mesh = useRef<THREE.Mesh>(null);
  useFrame((state) => {
    const p = progress.get();
    const travelled = p > LIFTOFF ? arcAt(Math.min(p, TRAIL_END)) : 0;
    material.uniforms.uTravelled.value = travelled;
    material.uniforms.uTime.value = state.clock.elapsedTime;
    material.uniforms.uAir.value = 1 - THREE.MathUtils.smoothstep(p, 0.42, 0.56);
    if (mesh.current) mesh.current.visible = p > LIFTOFF + 0.004 && p < 0.58;
  });
  return <mesh ref={mesh} geometry={geometry} material={material} frustumCulled={false} renderOrder={1} />;
}

/** Distance flown along the path by p (metres). */
const arcAt = (() => {
  const n = 1000;
  const ds = new Float64Array(n + 1);
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  flightPos(LIFTOFF, a);
  for (let i = 1; i <= n; i++) {
    flightPos(LIFTOFF + ((1 - LIFTOFF) * i) / n, b);
    ds[i] = ds[i - 1] + a.distanceTo(b);
    a.copy(b);
  }
  return (p: number) => {
    const f = THREE.MathUtils.clamp((p - LIFTOFF) / (1 - LIFTOFF), 0, 1) * n;
    const i = Math.floor(f);
    const j = Math.min(n, i + 1);
    return ds[i] + (ds[j] - ds[i]) * (f - i);
  };
})();

/**
 * Boil-off: liquid oxygen venting from the tanks while the stack stands
 * fuelled, white vapour blown downwind. Loops in time (not scroll), so the
 * rocket breathes while the reader pauses.
 */
const VENTS = [
  { y: 38.2, r: 5.3, a: 0.95 },
  { y: 68.4, r: 5.3, a: 1.25 },
  { y: 90.0, r: 3.5, a: 0.8 },
];
const VENT_PUFFS = 9;

function Vents({ progress }: { progress: MotionValue<number> }) {
  const texture = usePuffTexture();
  const refs = useRef<(THREE.Sprite | null)[]>([]);
  useFrame((state) => {
    const p = progress.get();
    const show = fkey(p, [0.155, 0.17, 0.197, 0.205], [0, 1, 1, 0]);
    const time = state.clock.elapsedTime;
    VENTS.forEach((vent, v) => {
      for (let i = 0; i < VENT_PUFFS; i++) {
        const sprite = refs.current[v * VENT_PUFFS + i];
        if (!sprite) continue;
        sprite.visible = show > 0.01;
        if (!sprite.visible) continue;
        const age = (time / 3.2 + i / VENT_PUFFS + v * 0.37) % 1;
        const out = 1.2 + 4 * age;
        sprite.position.set(Math.sin(vent.a) * (vent.r + out) + 9 * age * age, vent.y - 5 * age * age, Math.cos(vent.a) * (vent.r + out));
        const size = 1.6 + 7 * age;
        sprite.scale.set(size, size, 1);
        (sprite.material as THREE.SpriteMaterial).opacity = Math.sin(Math.PI * age) * 0.55 * show;
      }
    });
  });
  return (
    <>
      {Array.from({ length: VENTS.length * VENT_PUFFS }, (_, i) => (
        <sprite
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          visible={false}
        >
          <spriteMaterial map={texture} color="#f4f7fa" transparent depthWrite={false} opacity={0} />
        </sprite>
      ))}
    </>
  );
}

/* ------------------------------ the air breaking ------------------------------ */

/**
 * Shock collars: going through Mach 1 into max-Q (about T+66 s to T+90 s on
 * Apollo 11), the air condenses in thin white sheaths behind each shoulder of
 * the stack, flickering as the shock moves. Each is an open cone flaring back
 * from the shoulder; the vapour is densest where the eye looks along the sheet.
 */
const COLLARS = [
  { y: 47.6, r0: 5.5, r1: 13, length: 22 },
  { y: 81.5, r0: 3.7, r1: 10, length: 17 },
  { y: 106.0, r0: 2.1, r1: 7, length: 12 },
];

function useCollarMaterial() {
  return useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { uOn: { value: 0 }, uTime: { value: 0 }, uSeed: { value: 0 } },
        vertexShader: /* glsl */ `
          varying float vT;
          varying float vA;
          varying float vEdge;
          void main() {
            vT = clamp(-position.y, 0.0, 1.0);
            vA = atan(position.z, position.x);
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            vEdge = abs(dot(normalize(normalMatrix * normal), normalize(-mv.xyz)));
            gl_Position = projectionMatrix * mv;
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uOn;
          uniform float uTime;
          uniform float uSeed;
          varying float vT;
          varying float vA;
          varying float vEdge;
          float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
          float noise(vec2 p) {
            vec2 i = floor(p); vec2 f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
            return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
          }
          void main() {
            // Streaks swept back along the flow, churning.
            vec2 q = vec2(vA * 7.0 + uSeed, vT * 3.0 - uTime * 5.0);
            float n = 0.6 * noise(q) + 0.4 * noise(q * vec2(2.7, 1.9) + 3.1);
            float sheet = 0.35 + 0.65 * pow(1.0 - vEdge, 1.4);
            float a = sheet * smoothstep(0.0, 0.08, vT) * pow(1.0 - vT, 1.2) * smoothstep(0.2, 0.7, n);
            gl_FragColor = vec4(vec3(0.95, 0.97, 1.0), a * uOn);
          }
        `,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    [],
  );
}

function ShockCollars({ progress }: { progress: MotionValue<number> }) {
  const material = useCollarMaterial();
  const geometries = useMemo(
    () => COLLARS.map((c) => new THREE.CylinderGeometry(c.r0, c.r1, 1, 56, 6, true).translate(0, -0.5, 0)),
    [],
  );
  const group = useRef<THREE.Group>(null);
  useFrame((state) => {
    const p = progress.get();
    const t = state.clock.elapsedTime;
    // The shock walks up and down the stack: a nervous flicker on top of the build and fade.
    const on = fkey(p, [0.333, 0.346, 0.384, 0.402], [0, 1, 1, 0]) * (0.72 + 0.18 * Math.sin(t * 23) + 0.1 * Math.sin(t * 57));
    material.uniforms.uOn.value = on;
    material.uniforms.uTime.value = t;
    if (group.current) group.current.visible = on > 0.01;
  });
  return (
    <group ref={group} visible={false}>
      {COLLARS.map((c, i) => (
        <mesh key={i} geometry={geometries[i]} material={material} position={[0, c.y, 0]} scale={[1, c.length, 1]} renderOrder={6} />
      ))}
    </group>
  );
}

/**
 * Staging, as in the classic painting of Apollo's S-IC separation: the
 * fireball ring, and around it a vortex of vapour and exhaust thrown out
 * from the separation plane, swirling as it expands and falls back.
 */
const SWIRL = PHONE ? 60 : 110;
const SWIRL_SEEDS = Array.from({ length: SWIRL }, (_, i) => ({
  angle: (i / SWIRL) * Math.PI * 2 + Math.sin(i * 7.1) * 0.2,
  lane: (i % 3) / 2,
  size: 0.7 + ((i * 0.618) % 1) * 0.6,
}));

function StagingSwirl({ progress }: { progress: MotionValue<number> }) {
  const texture = usePuffTexture();
  const refs = useRef<(THREE.Sprite | null)[]>([]);
  useFrame(() => {
    const p = progress.get();
    const s = (p - 0.562) / 0.07;
    SWIRL_SEEDS.forEach((seed, i) => {
      const sprite = refs.current[i];
      if (!sprite) return;
      sprite.visible = s > 0 && s < 1;
      if (!sprite.visible) return;
      const e = 1 - Math.pow(1 - s, 2.2);
      const r = 9 + (22 + 18 * seed.lane) * e;
      const a = seed.angle + e * (1.1 + seed.lane * 0.6);
      sprite.position.set(Math.cos(a) * r, 42 - 26 * e - seed.lane * 8 * e, Math.sin(a) * r);
      const size = (6 + 30 * e) * seed.size;
      sprite.scale.set(size, size, 1);
      const material = sprite.material as THREE.SpriteMaterial;
      // Wisps, not a wall: thin enough to see the stages and the stars through.
      material.opacity = Math.min(1, s * 3.5) * Math.pow(1 - s, 1.6) * 0.42;
      // Fire-lit near the ring, cooling to the lavender-white of the painting as it spreads.
      const warm = 1 - THREE.MathUtils.smoothstep(e, 0.05, 0.35);
      material.color.setRGB(1.15, 0.95 - 0.35 * warm + 0.1 * e, 1.1 - 0.65 * warm);
    });
  });
  return (
    <>
      {SWIRL_SEEDS.map((_, i) => (
        <sprite
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          visible={false}
        >
          <spriteMaterial map={texture} transparent depthWrite={false} opacity={0} />
        </sprite>
      ))}
    </>
  );
}

/**
 * Small jets that fire for a moment, all sharing one look and one timing:
 * stage 1's retro-rockets (in the engine fairings, firing forward to pull it
 * back), the interstage's ullage motors (firing aft to settle stage 2's
 * propellant), and the hot core of each of stage 2's five J-2s.
 */
function Jets({
  progress,
  at,
  y,
  radius,
  length,
  look,
  up = false,
  on,
}: {
  progress: MotionValue<number>;
  at: [number, number][];
  y: number;
  radius: number;
  length: number;
  look: PlumeLook;
  up?: boolean;
  on: (p: number) => number;
}) {
  const material = useMemo(() => plumeMaterial(look), [look]);
  const geometry = usePlumeGeometry();
  const group = useRef<THREE.Group>(null);
  useFrame((state) => {
    const k = on(progress.get());
    material.uniforms.uOpacity.value = k;
    material.uniforms.uTime.value = state.clock.elapsedTime;
    if (group.current) {
      group.current.visible = k > 0.01;
      group.current.scale.y = 0.3 + 0.7 * k;
    }
  });
  return (
    <group ref={group} position={[0, y, 0]} visible={false}>
      {at.map(([x, z], i) => (
        <mesh
          key={i}
          geometry={geometry}
          material={material}
          position={[x, 0, z]}
          rotation={[up ? Math.PI : 0, 0, 0]}
          scale={[radius, length, radius]}
          renderOrder={3}
        />
      ))}
    </group>
  );
}

const ring = (n: number, r: number, phase: number): [number, number][] =>
  Array.from({ length: n }, (_, k) => [r * Math.cos(phase + (k * 2 * Math.PI) / n), -r * Math.sin(phase + (k * 2 * Math.PI) / n)]);
const RETRO_AT = ring(4, 6.6, Math.PI / 4);
const ULLAGE_AT = ring(8, 5.33, Math.PI / 8);
const J2_AT: [number, number][] = [[0, 0], ...ring(4, 2.4, Math.PI / 4)];
const retroOn = (p: number) => fkey(p, [0.558, 0.562, 0.574, 0.582], [0, 1, 1, 0]);
const ullageOn = (p: number) => fkey(p, [0.559, 0.564, 0.584, 0.592], [0, 1, 1, 0]);
const j2On = (p: number) => Math.min(fkey(p, [0.57, 0.585], [0, 1]), fkey(p, [0.866, 0.874], [1, 0]));

/* ------------------------------ vehicle ------------------------------ */

function setOpacity(object: THREE.Object3D, opacity: number) {
  object.visible = opacity > 0.01;
  object.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh) return;
    const material = mesh.material as THREE.MeshStandardMaterial;
    material.transparent = opacity < 0.999;
    material.opacity = opacity;
  });
}

export type LabelSpec = { group: Group; text: string; color: string; radius: number; y: number };

/**
 * The holo logo stickers the team presses on (metres on the stack), and when
 * (scroll; the camera is close on each at that moment). The Next Decade goes
 * on stage 1: the contest they won is the first stage, and it falls away.
 * PassionSeed goes on the third stage, the part that reaches orbit; it is
 * turned a quarter so it stands upright once the rocket lies nose-right in
 * orbit. phi -0.31 cancels the roll program, so afterwards each faces the camera.
 */
const STICKERS = [
  {
    id: "next-decade",
    group: "stage1" as Group,
    url: "/request-for-winners/sticker-next-decade.webp",
    imageAspect: 4096 / 1636,
    turn: false,
    radius: 5.09,
    phi: -0.31,
    width: 6.0,
    y: 36,
    at: [0.122, 0.138] as [number, number],
  },
  {
    id: "passionseed",
    group: "upper" as Group,
    url: "/request-for-winners/sticker-passionseed.webp",
    imageAspect: 1,
    turn: true,
    radius: 3.35,
    phi: -0.31,
    width: 5.4,
    y: 88.2,
    at: [0.142, 0.156] as [number, number],
  },
];

function useStickers() {
  return useMemo(
    () =>
      STICKERS.map((spec) => {
        // Phones get half-size sticker canvases: a quarter of the texture memory, still sharp at phone sizes.
        const sticker = logoSticker(spec.url, spec.imageAspect, spec.turn, PHONE ? 512 : 1024);
        return {
          ...spec,
          geometry: stickerGeometry(spec.radius, spec.phi, spec.width, spec.width / sticker.aspect),
          material: holoMaterial(sticker),
        };
      }),
    [],
  );
}

/* ------------------------------ crew ------------------------------ */

/**
 * The crew: P'Seed (public/brand/pseed), pixel art, so nearest-neighbour
 * filtering and no smoothing. Each stands as a billboard; `cheer` is the
 * scroll range where they cheer instead of idling.
 */
type CrewMember = { pos: [number, number, number]; size: number; cheer: [number, number]; phase: number; outfit: PSeedOutfitId };

function crewList(): CrewMember[] {
  const crew: CrewMember[] = [
    // On the swing arms, pressing the stickers on.
    { pos: [-9.5, 36.6, 4], size: 4.4, cheer: [0.138, 0.2], phase: 0.2, outfit: "crew" },
    { pos: [-7.5, 95.8, 3], size: 4, cheer: [0.156, 0.2], phase: 1.1, outfit: "crew2" },
    // On the launcher deck while the stack goes up.
    { pos: [-24, 0, 14], size: 5.5, cheer: [0.17, 0.2], phase: 0.6, outfit: "crew2" },
    { pos: [16, 0, 15], size: 5.5, cheer: [0.17, 0.2], phase: 1.7, outfit: "crew" },
    { pos: [26, 0, -4], size: 5.5, cheer: [0.17, 0.2], phase: 2.4, outfit: "crew2" },
  ];
  // The crowd at the lift-off viewpoint: between the shot-2 camera and the pad, on the ground.
  const shot = cameraAt(0.2);
  const az = THREE.MathUtils.degToRad(shot.az);
  const cam = new THREE.Vector3(Math.sin(az), 0, Math.cos(az)).multiplyScalar(shot.dist * Math.cos(THREE.MathUtils.degToRad(shot.el)));
  const side = new THREE.Vector3(Math.cos(az), 0, -Math.sin(az));
  const fans: PSeedOutfitId[] = ["fan-a", "fan-b", "fan-c", "fan-b", "fan-a", "fan-c"];
  for (let i = 0; i < 11; i++) {
    // Phones see the shot taller and narrower: stand the crowd further off so it never buries the frame.
    const along = (PHONE ? 0.62 : 0.74) + 0.035 * (i % 4) + (i > 6 ? 0.03 : 0);
    const spread = (i - 5) * 9 + (i % 2 ? 3 : -2);
    const at = cam.clone().multiplyScalar(along).add(side.clone().multiplyScalar(spread));
    crew.push({ pos: [at.x, -7.6, at.z], size: 5 + (i % 3) * 0.8, cheer: [0.19, 0.3], phase: i * 0.37, outfit: fans[i % fans.length] });
  }
  return crew;
}

/**
 * One small sheet per outfit, drawn from P'Seed's 32x32 grids (./pseedOutfits.ts):
 * the six frames side by side, 192x32, nearest-neighbour. A few kilobytes each
 * on the GPU instead of the 3072 px sheets, and pixel-exact at any whole-number scale.
 */
function usePseedSheets(crew: CrewMember[]) {
  return useMemo(() => {
    const sheets = new Map<PSeedOutfitId, THREE.CanvasTexture>();
    const sheetFor = (outfit: PSeedOutfitId) => {
      const cached = sheets.get(outfit);
      if (cached) return cached;
      const c = document.createElement("canvas");
      c.width = 32 * PSEED_SHEET_FRAMES.length;
      c.height = 32;
      const ctx = c.getContext("2d")!;
      const palette = pseedOutfitPalette(outfit);
      PSEED_SHEET_FRAMES.forEach((frame, f) => {
        pseedOutfitGrid(outfit, frame).forEach((row, y) => {
          for (let x = 0; x < row.length; x++) {
            const colour = palette[row[x]];
            if (!colour || row[x] === ".") continue;
            ctx.fillStyle = colour;
            ctx.fillRect(f * 32 + x, y, 1, 1);
          }
        });
      });
      const t = new THREE.CanvasTexture(c);
      t.magFilter = THREE.NearestFilter;
      t.minFilter = THREE.NearestFilter;
      t.generateMipmaps = false;
      t.colorSpace = THREE.SRGBColorSpace;
      sheets.set(outfit, t);
      return t;
    };
    // Each member gets its own view of its outfit's sheet (shared image), so frames can differ.
    return crew.map((member) => {
      const t = sheetFor(member.outfit).clone();
      t.repeat.set(1 / PSEED_SHEET_FRAMES.length, 1);
      return t;
    });
  }, [crew]);
}

/** Which frame a crew member shows: idle, flick and a blink while waiting; cheer and wink while cheering. */
function pseedFrame(time: number, p: number, member: CrewMember): number {
  const cheering = p >= member.cheer[0] && p <= member.cheer[1];
  const beat = Math.floor((time + member.phase) * (cheering ? 5 : 2.2));
  if (cheering) return beat % 2 === 0 ? 5 : 4;
  return [0, 3, 0, 3, 2][beat % 5];
}

/* ------------------------------ vehicle ------------------------------ */

/** Soot after ignition (shared with the hardstand's scorch), frost while fuelled: shared by every textured material. */
const SURFACE: SurfaceUniforms = { uSoot: ATM.uSoot, uFrost: { value: 0 } };

function useCleanClone(url: string) {
  const { scene } = useGLTF(url);
  return useMemo(() => {
    const root = scene.clone(true);
    root.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      const material = (mesh.material as THREE.MeshStandardMaterial).clone();
      const kind = surfaceFor(material.name);
      addSurfaceDetail(material, kind, SURFACE);
      if (kind === "truss") mesh.customDepthMaterial = trussDepthMaterial();
      mesh.material = material;
    });
    // Sculta models Z-up; glTF is Y-up. Turn it upright if the exporter kept Z.
    const size = new THREE.Box3().setFromObject(root).getSize(new THREE.Vector3());
    if (size.z > size.y * 1.05) root.rotation.x = -Math.PI / 2;
    root.updateMatrixWorld(true);
    return root;
  }, [scene]);
}

/** When each part leaves, and how it moves away (see releasedMatrix). */
const RELEASE: Partial<Record<Group, { at: number; keep: number; push: number; tumble: number; side?: number; fade: [number, number] }>> = {
  stage1: { at: 0.56, keep: 0.93, push: -420, tumble: 0.45, fade: [0.7, 0.8] },
  interstage: { at: 0.61, keep: 0.94, push: -300, tumble: -0.6, side: 120, fade: [0.68, 0.76] },
  tower: { at: 0.63, keep: 1.04, push: 900, tumble: -0.5, side: -160, fade: [0.68, 0.74] },
  stage2: { at: 0.875, keep: 0.95, push: -380, tumble: 0.4, fade: [0.95, 0.99] },
};

/** While stacking: how far above its place each part hangs on the crane (starting out of frame), and when it is lowered in. */
const STACK_IN: Record<Group, { from: number; at: [number, number] }> = {
  stage1: { from: 60, at: [0, 0.05] },
  interstage: { from: 40, at: [0.035, 0.065] },
  stage2: { from: 55, at: [0.045, 0.085] },
  upper: { from: 60, at: [0.075, 0.11] },
  tower: { from: 45, at: [0.1, 0.12] },
};

function Saturn({
  progress,
  descent,
  labels,
  labelEls,
}: {
  progress: MotionValue<number>;
  descent: MotionValue<number>;
  labels: LabelSpec[];
  labelEls: React.RefObject<(HTMLElement | null)[]>;
}) {
  const root = useCleanClone(SATURN_URL);
  const pad = useCleanClone(PAD_URL);
  // The seven swing arms (pad.sculta arm0..arm6), hinged at the tower's face.
  const arms = useMemo(
    () => Array.from({ length: 7 }, (_, i) => pad.getObjectByName(`arm${i}`)).filter((arm): arm is THREE.Object3D => !!arm),
    [pad],
  );
  const stickers = useStickers();
  const crew = useMemo(() => crewList(), []);
  const pseed = usePseedSheets(crew);
  const ground = useGroundMaterial();
  const blob = useBlobTexture();
  const sun = useRef<THREE.DirectionalLight>(null);
  const sunTarget = useMemo(() => new THREE.Object3D(), []);
  const staticWorld = useRef<THREE.Group>(null);
  const lastPose = useRef({ p: -1, d: -1 });

  const parts = useMemo(() => {
    const take = (name: Group) => {
      const node = root.getObjectByName(name) ?? new THREE.Group();
      const holder = new THREE.Group();
      holder.applyMatrix4(node.parent ? node.parent.matrixWorld : new THREE.Matrix4());
      holder.add(node.clone(true));
      return holder;
    };
    return {
      stage1: take("stage1"),
      interstage: take("interstage"),
      stage2: take("stage2"),
      upper: take("upper"),
      tower: take("tower"),
    } satisfies Record<Group, THREE.Object3D>;
  }, [root]);

  const vehicle = useRef<THREE.Group>(null);
  const wrap = {
    stage1: useRef<THREE.Group>(null),
    interstage: useRef<THREE.Group>(null),
    stage2: useRef<THREE.Group>(null),
    upper: useRef<THREE.Group>(null),
    tower: useRef<THREE.Group>(null),
  };
  const crewRefs = useRef<(THREE.Sprite | null)[]>([]);
  const cables = useRef<Partial<Record<Group, THREE.Group | null>>>({});
  const f1 = useRef<PlumeHandle>(null);
  const j2a = useRef<PlumeHandle>(null);
  const j2b = useRef<PlumeHandle>(null);
  const ring = useRef<THREE.Mesh>(null);
  const ringMat = useRingMaterial();
  const engineLight = useRef<THREE.PointLight>(null);
  const stagingLight = useRef<THREE.PointLight>(null);

  useLayoutEffect(() => {
    for (const g of Object.keys(parts) as Group[]) setOpacity(parts[g], 0);
  }, [parts]);

  // Scratch objects, reused every frame.
  const m = useMemo(
    () => ({
      v: new THREE.Matrix4(),
      inv: new THREE.Matrix4(),
      rel: new THREE.Matrix4(),
      a: new THREE.Vector3(),
      b: new THREE.Vector3(),
      cam: new THREE.Vector3(),
      aim: new THREE.Vector3(),
      pad: new THREE.Vector3(),
      anchor: new THREE.Vector3(),
    }),
    [],
  );

  // The camera and the vehicle move first, before the sky reads the camera.
  useFrame((state) => {
    const p = progress.get();
    const time = state.clock.elapsedTime;
    const { size } = state;
    const wide = size.width >= 1024;
    const veh = vehicle.current;
    if (!veh) return;

    // Shadows are redrawn only when something that casts them has moved (scroll), not every frame.
    const d = descent.get();
    if (p !== lastPose.current.p || d !== lastPose.current.d) {
      state.gl.shadowMap.needsUpdate = true;
      lastPose.current = { p, d };
    }

    // The opening fall from orbit: the pad world (and the stack on it) is drawn shrunk about the ground under the pad.
    VIEW.descent = d;
    const kd = descentScale(VIEW.descent);

    // Vehicle on its path.
    vehicleMatrix(p, m.v);
    if (kd > 1) m.v.premultiply(m.rel.makeScale(1 / kd, 1 / kd, 1 / kd).setPosition(0, -7.6 + 7.6 / kd, 0));
    veh.matrix.copy(m.v);
    veh.matrixWorldNeedsUpdate = true;
    m.inv.copy(m.v).invert();

    // Each part: lowered into place while stacking, then flying with the stack, then on its own.
    for (const g of Object.keys(wrap) as Group[]) {
      const w = wrap[g].current;
      if (!w) continue;
      const rel = RELEASE[g];
      const stackIn = STACK_IN[g];
      let opacity = p >= stackIn.at[0] ? 1 : 0;
      if (rel && p > rel.at) {
        releasedMatrix(p, rel.at, mid(g), rel, m.rel);
        w.matrix.copy(m.inv).multiply(m.rel);
        opacity = Math.min(opacity, fkey(p, rel.fade, [1, 0]));
      } else {
        const t = fkey(p, stackIn.at, [1, 0]);
        w.matrix.makeTranslation(0, stackIn.from * t * t, 0);
      }
      // The crane's cable and hook stay on until just after the part is set down.
      const cable = cables.current[g];
      if (cable) cable.visible = p >= stackIn.at[0] && p < stackIn.at[1] + 0.012;
      w.matrixWorldNeedsUpdate = true;
      setOpacity(parts[g], opacity);
      for (const sticker of stickers) {
        if (sticker.group !== g) continue;
        const u = sticker.material.uniforms;
        u.uReveal.value = ease(fkey(p, sticker.at, [0, 1]));
        u.uOpacity.value = opacity;
        u.uTime.value = time;
      }
    }

    // Engines.
    const f1On = Math.min(fkey(p, [0.18, 0.205], [0, 1]), fkey(p, [0.545, 0.553], [1, 0]));
    // As the air thins the F-1 plume balloons out, wider and longer than the stage (painting; Apollo 11 film at T+2 min).
    f1.current?.set(f1On, fkey(p, [0.24, 0.4, 0.55], [1, 1.9, 4.6]), time, fkey(p, [0.3, 0.55], [1, 2.4]));
    j2a.current?.set(Math.min(fkey(p, [0.57, 0.585], [0, 1]), fkey(p, [0.866, 0.874], [1, 0])), 1.5, time);
    // In vacuum the exhaust spreads wide and faint instead of holding a column.
    j2b.current?.set(0.7 * Math.min(fkey(p, [0.882, 0.895], [0, 1]), fkey(p, [0.945, 0.953], [1, 0])), 3.2, time, 0.8);
    // The flame lights the pad, the tower and the underside of the cloud it makes (refs 05, 06, 14).
    if (engineLight.current) engineLight.current.intensity = 4200 * f1On * (0.88 + 0.12 * Math.sin(time * 31));
    if (stagingLight.current) {
      const fire = fkey(p, [0.562, 0.567, 0.585, 0.6], [0, 1, 0.6, 0]);
      const j2 = j2On(p);
      stagingLight.current.intensity = 900 * fire + 260 * j2 * (0.9 + 0.1 * Math.sin(time * 37));
      stagingLight.current.color.setRGB(1, 0.62 + 0.3 * (j2 / (fire + j2 + 1e-3)), 0.32 + 0.6 * (j2 / (fire + j2 + 1e-3)));
    }
    // Swing arms retract at T-0, bottom to top, swinging round the tower face and away from the stack.
    arms.forEach((arm, i) => {
      const a = 1.35 * ease(fkey(p, [0.186 + 0.0012 * i, 0.192 + 0.0012 * i], [0, 1]));
      arm.rotation.y = a;
      arm.position.set(ARM_HINGE_X - ARM_HINGE_X * Math.cos(a), 0, ARM_HINGE_X * Math.sin(a));
    });
    SURFACE.uSoot.value = fkey(p, [0.185, 0.3], [0, 1]);
    SURFACE.uFrost.value = fkey(p, [0.158, 0.175, 0.198, 0.235], [0, 1, 1, 0]);
    // Space: harder light, less sky fill.
    state.scene.environmentIntensity = fkey(p, [0.3, 0.6], [1, 0.35]);

    // The static world (pad, ground, crew) at the sky's scale: shrunk about the ground under the pad.
    const k = sceneScale(p);
    if (staticWorld.current) {
      staticWorld.current.scale.setScalar(1 / k);
      staticWorld.current.position.set(0, -7.6 + 7.6 / k, 0);
    }

    // The sun's shadow box rides with the stack.
    if (sun.current) {
      m.a.set(0, 55, 0).applyMatrix4(m.v);
      sunTarget.position.copy(m.a);
      sunTarget.updateMatrixWorld();
      sun.current.position.copy(m.a).addScaledVector(SUN_DIR, 700);
    }

    // The separation flash travels rearward, keeping its size.
    if (ring.current) {
      ring.current.position.y = 42.1 - 20 * fkey(p, [0.565, 0.69], [0, 1]);
      ringMat.uniforms.uOpacity.value = fkey(p, [0.565, 0.58, 0.69], [0, 1, 0]);
      ring.current.visible = ringMat.uniforms.uOpacity.value > 0.01;
    }

    // Crew frames (their on-screen size is set after the camera moves, below).
    crew.forEach((member, i) => {
      pseed[i].offset.x = pseedFrame(time, p, member) / PSEED_SHEET_FRAMES.length;
    });

    // Camera: aim at a point up the stack, orbit it by azimuth/elevation/distance.
    const shot = cameraAt(p);
    if (VIEW.descent > 0) {
      // From orbit, looking down past the limb at the pad, then down through the deck into shot 1.
      const e = ease(VIEW.descent);
      shot.el += (17 - shot.el) * e;
      shot.az *= 1 - e;
      shot.dist = Math.exp(Math.log(shot.dist) + (Math.log(430) - Math.log(shot.dist)) * e);
      shot.aim *= 1 - e;
      shot.frame *= 1 - e;
      shot.shake = 0;
    }
    // Phones see the Demo Day screen as a 16:9 band of a tall frame: stand back so the sticker fits it.
    if (PHONE) shot.dist *= 1 + 1.5 * stageAt(p);
    VIEW.subject = shot.dist * kd;
    m.aim.set(0, shot.aim, 0).applyMatrix4(m.v);
    // On the ground the camera stays put and only tilts a little after the rocket.
    flightPos(LIFTOFF, m.pad);
    m.pad.y += shot.aim + Math.min(flightPos(p, m.b).y * 0.35, 90);
    m.aim.lerpVectors(m.pad, m.aim, shot.follow);
    const az = THREE.MathUtils.degToRad(shot.az);
    const el = THREE.MathUtils.degToRad(shot.el);
    m.cam.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(shot.dist).add(m.aim);
    // Shake: buffeting scaled to the shot distance.
    const amp = shot.shake * shot.dist * 0.006;
    m.cam.x += wobble(time, 1) * amp;
    m.cam.y += wobble(time, 2) * amp;
    m.aim.x += wobble(time, 3) * amp * 0.6;
    m.aim.y += wobble(time, 4) * amp * 0.6;
    const camera = state.camera as THREE.PerspectiveCamera;
    camera.position.copy(m.cam);
    camera.lookAt(m.aim);
    camera.rotateZ(wobble(time, 5) * 0.004 * shot.shake);
    // Framing: the subject sits right of centre on wide screens (text on the left), low on phones.
    if (wide) camera.setViewOffset(size.width, size.height, -shot.frame * 0.5 * size.width, 0, size.width, size.height);
    else camera.setViewOffset(size.width, size.height, 0, -shot.frame * 0.42 * size.height, size.width, size.height);
    camera.updateProjectionMatrix();

    // Part labels while the stack stands complete: anchored at each part's silhouette, projected to the screen.
    const labelOpacity = fkey(p, [0.166, 0.176, 0.19, 0.2], [0, 1, 1, 0]);
    const els = labelEls.current ?? [];
    veh.updateMatrixWorld(true);
    labels.forEach((label, i) => {
      const el = els[i];
      if (!el) return;
      el.style.opacity = String(labelOpacity);
      if (labelOpacity <= 0) return;
      m.anchor.set(label.radius, label.y, 0).applyMatrix4(veh.matrixWorld);
      m.anchor.project(camera);
      const x = ((m.anchor.x + 1) / 2) * size.width;
      const y = ((1 - m.anchor.y) / 2) * size.height;
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translateY(-50%)`;
    });
  }, -1);

  // Crew sizes, snapped to whole multiples of the 32 px grid on screen, from this frame's camera.
  const crewScratch = useMemo(() => ({ pos: new THREE.Vector3(), dir: new THREE.Vector3() }), []);
  useFrame((state) => {
    const cam = state.camera as THREE.PerspectiveCamera;
    const heightPx = state.size.height * state.viewport.dpr;
    if (heightPx <= 0) return;
    const k = sceneScale(progress.get());
    const pxPerUnitAtOne = heightPx / (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)));
    cam.getWorldDirection(crewScratch.dir);
    crew.forEach((member, i) => {
      const sprite = crewRefs.current[i];
      if (!sprite) return;
      sprite.getWorldPosition(crewScratch.pos);
      const depth = crewScratch.pos.sub(cam.position).dot(crewScratch.dir);
      if (depth <= cam.near) {
        sprite.visible = false;
        return;
      }
      const px = pxPerUnitAtOne / depth;
      const worldSize = member.size / k;
      // Smaller than half a grid on screen, a pixel character cannot be drawn honestly: leave it out.
      sprite.visible = worldSize * px >= 16;
      const steps = Math.max(1, Math.round((worldSize * px) / 32));
      const local = ((steps * 32) / px) * k;
      sprite.scale.set(local, local, 1);
    });
  });

  const holder = (g: Group, extra?: React.ReactNode) => (
    <group ref={wrap[g]} matrixAutoUpdate={false}>
      <primitive object={parts[g]} />
      {/* Crane: a steel cable up out of frame, a spreader bar and slings onto the part. */}
      <group
        ref={(el) => {
          cables.current[g] = el;
        }}
        position={[0, SPAN[g][1], 0]}
        visible={false}
      >
        <mesh position={[0, 160, 0]} material={craneMaterial}>
          <cylinderGeometry args={[0.07, 0.07, 312, 6]} />
        </mesh>
        <mesh position={[0, 3.2, 0]} material={craneMaterial}>
          <boxGeometry args={[RADIUS[g] * 1.7, 0.45, 0.45]} />
        </mesh>
        {[-1, 1].map((side) => (
          <mesh key={side} position={[side * RADIUS[g] * 0.62, 1.6, 0]} rotation={[0, 0, side * 0.33]} material={craneMaterial}>
            <cylinderGeometry args={[0.04, 0.04, 3.4, 4]} />
          </mesh>
        ))}
      </group>
      {stickers
        .filter((sticker) => sticker.group === g)
        .map((sticker) => (
          <mesh key={sticker.id} geometry={sticker.geometry} material={sticker.material} position={[0, sticker.y, 0]} renderOrder={4} />
        ))}
      {extra}
    </group>
  );

  return (
    <>
      {/* The pad and the ground: shrunk about the pad's base as the sky's ground scale grows, so they stay where the sky puts them. */}
      <group ref={staticWorld}>
      <primitive object={pad} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -7.6, 0]} material={ground} receiveShadow renderOrder={-5}>
        <circleGeometry args={[2000, 96]} />
      </mesh>
      <PadSmoke progress={progress} />
      <Vents progress={progress} />
      {crew
        .filter((member) => member.pos[1] <= 0)
        .map((member, i) => (
          <mesh
            key={i}
            position={[member.pos[0] + member.size * 0.12, member.pos[1] + 0.04, member.pos[2]]}
            rotation={[-Math.PI / 2, 0, 0]}
            scale={[member.size * 0.62, member.size * 0.3, 1]}
            renderOrder={-4}
          >
            <planeGeometry />
            <meshBasicMaterial map={blob} transparent depthWrite={false} />
          </mesh>
        ))}
      {crew.map((member, i) => (
        <sprite
          key={i}
          ref={(el) => {
            crewRefs.current[i] = el;
          }}
          position={member.pos}
          scale={[member.size, member.size, 1]}
          center={new THREE.Vector2(0.5, 0)}
        >
          <spriteMaterial map={pseed[i]} transparent alphaTest={0.5} />
        </sprite>
      ))}
      </group>

      <ExhaustTrail progress={progress} />
      <group ref={vehicle} matrixAutoUpdate={false}>
        {holder(
          "stage1",
          <>
            <Plume y={0} radius={5.4} length={42} outer={F1_OUTER} core={F1_CORE} collar plumeRef={f1} />
            <Jets progress={progress} at={RETRO_AT} y={8} radius={0.7} length={26} look={F1_CORE} up on={retroOn} />
            <pointLight ref={engineLight} position={[0, -6, 8]} color="#ffb060" intensity={0} distance={280} decay={1.3} />
          </>,
        )}
        {holder("interstage", <Jets progress={progress} at={ULLAGE_AT} y={42.2} radius={0.55} length={7} look={F1_OUTER} on={ullageOn} />)}
        {holder(
          "stage2",
          <>
            <Plume y={44.4} radius={3.3} length={34} outer={J2_OUTER} core={J2_CORE} plumeRef={j2a} />
            <Jets progress={progress} at={J2_AT} y={44.4} radius={0.95} length={4.5} look={J2_CORE} on={j2On} />
            {/* The fireball at separation, then the J-2s, light both faces of the gap. */}
            <pointLight ref={stagingLight} position={[0, 43, 0]} distance={90} decay={1.3} intensity={0} />
          </>,
        )}
        {holder("upper", <Plume y={74.9} radius={1.1} length={24} outer={J2_OUTER} core={J2_CORE} plumeRef={j2b} />)}
        {holder("tower")}
        <ShockCollars progress={progress} />
        <StagingSwirl progress={progress} />
        <mesh ref={ring} material={ringMat} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
          <ringGeometry args={[4.6, 9.2, 72, 1]} />
        </mesh>
      </group>
      <primitive object={sunTarget} />
      <directionalLight
        ref={sun}
        target={sunTarget}
        castShadow
        intensity={SUN_INTENSITY}
        color={SUN_COLOR}
        shadow-mapSize={PHONE ? [1024, 1024] : [2048, 2048]}
        shadow-bias={-0.0003}
        shadow-normalBias={0.05}
        shadow-camera-left={-170}
        shadow-camera-right={170}
        shadow-camera-top={170}
        shadow-camera-bottom={-170}
        shadow-camera-near={10}
        shadow-camera-far={1500}
      />
    </>
  );
}

/**
 * The canvas. It only draws while the launch section is on screen (`active`).
 */
/** Tells the page if the browser drops this canvas's WebGL context; the listener goes before R3F's own teardown. */
function ContextLossWatch({ onLost }: { onLost?: () => void }) {
  const gl = useThree((state) => state.gl);
  useEffect(() => {
    const el = gl.domElement;
    const handle = (event: Event) => {
      event.preventDefault();
      onLost?.();
    };
    el.addEventListener("webglcontextlost", handle);
    return () => el.removeEventListener("webglcontextlost", handle);
  }, [gl, onLost]);
  return null;
}

/** Reports the canvas's on-screen scale in steps of 0.1, so the drawing buffer follows it into the rooms without re-rendering every frame. */
function RoomResolution({ progress, wide, onChange }: { progress: MotionValue<number>; wide: boolean; onChange: (scale: number) => void }) {
  const last = useRef(1);
  useFrame(() => {
    const scale = Math.round(canvasScaleAt(progress.get(), wide) * 10) / 10;
    if (scale !== last.current) {
      last.current = scale;
      onChange(scale);
    }
  });
  return null;
}

/** Says when the scene is really on screen: models loaded, shaders built, one frame drawn. */
function FirstFrame({ onDrawn }: { onDrawn?: () => void }) {
  const frames = useRef(0);
  useFrame(() => {
    frames.current += 1;
    // This runs before each draw, so the second call means the first frame is out.
    if (frames.current === 2) onDrawn?.();
  });
  return null;
}

export function SaturnScene({
  progress,
  descent,
  active,
  wide,
  labels,
  labelEls,
  onLost,
  onDrawn,
}: {
  progress: MotionValue<number>;
  /** 1 while the camera falls from orbit to the pad at the start, then 0. */
  descent: MotionValue<number>;
  active: boolean;
  /** The rooms' wide layout (1024px and up): picks the screen rect the canvas shrinks into. */
  wide: boolean;
  /** Called if the browser drops the WebGL context. */
  onLost?: () => void;
  /** Called once, when the first frame is on screen. */
  onDrawn?: () => void;
  labels: LabelSpec[];
  /** Plain DOM labels the scene positions each frame (one per entry in `labels`). */
  labelEls: React.RefObject<(HTMLElement | null)[]>;
}) {
  // Resolution follows the device: start modest on phones, then let the frame rate move it within the range.
  const [range] = useState<[number, number]>(() => (PHONE ? [0.7, 1.25] : [1, 1.6]));
  const [dpr, setDpr] = useState(() => (PHONE ? 1 : 1.4));
  // Inside a room the canvas is drawn at about half size: render about a quarter of the pixels.
  const [room, setRoom] = useState(1);
  // Baked once: a fresh element on every render would make drei bake the cube map again.
  const environment = useMemo(
    () =>
      HALF_FLOAT_OK ? (
        <Environment frames={1} resolution={PHONE ? 64 : 128}>
          <EnvSky />
        </Environment>
      ) : (
        <hemisphereLight args={["#9cbcff", "#2a2c22", 1.1]} />
      ),
    [],
  );
  return (
    <Canvas
      className="!absolute inset-0"
      frameloop={active ? "always" : "never"}
      dpr={Math.max(0.6, dpr * Math.max(room, 0.7))}
      onCreated={({ gl }) => {
        gl.shadowMap.autoUpdate = false;
      }}
      shadows="soft"
      // Measure layout size, not the on-screen box: the rooms scale this canvas down with a CSS transform.
      resize={{ offsetSize: true, scroll: false }}
      gl={{ alpha: true, antialias: true, powerPreference: "high-performance" }}
      camera={{ fov: 34, position: [0, 40, 300], near: 1, far: 120000 }}
      style={{ pointerEvents: "none" }}
    >
      <PerformanceMonitor
        onChange={({ factor }) => setDpr(Math.round((range[0] + (range[1] - range[0]) * factor) * 20) / 20)}
        flipflops={3}
        onFallback={() => setDpr(range[0])}
      />
      {environment}
      <ContextLossWatch onLost={onLost} />
      <RoomResolution progress={progress} wide={wide} onChange={setRoom} />
      <Sky progress={progress} />
      <Saturn progress={progress} descent={descent} labels={labels} labelEls={labelEls} />
      <FirstFrame onDrawn={onDrawn} />
    </Canvas>
  );
}

useGLTF.preload(SATURN_URL);
useGLTF.preload(PAD_URL);
