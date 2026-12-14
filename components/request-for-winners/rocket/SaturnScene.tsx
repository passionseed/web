import { useImperativeHandle, useLayoutEffect, useMemo, useRef, type Ref } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import type { MotionValue } from "framer-motion";

import { holoMaterial, logoSticker, stickerGeometry } from "./holoStickers";
import { Sky } from "./Sky";

/**
 * The Saturn V in 3D, flown by scroll. The model is built with Sculta from
 * ./saturn-v.sculta (metres, engine exits at 0, 124 m tall) and exported as
 * public/request-for-winners/saturn-v.glb with five groups: stage1,
 * interstage, stage2, upper (S-IVB + instrument unit + adapter + CSM), tower.
 *
 * Flight, against the Apollo 11 sequence (simplified, scaled to scroll):
 *   .00-.17  stacked from the bottom up
 *   .18      F-1 ignition; .20 lift-off; pitch-over begins at .23
 *   .55      F-1 cutoff; .56 stage 1 separates and tumbles away
 *   .57      S-II ignition; the ullage flash ring travels rearward
 *   .61      interstage ring drops; .63 escape tower jettisons
 *   .87      S-II cutoff and separation (with the S-IVB adapter)
 *   .88-.95  S-IVB burn; then coast in orbit with the CSM attached
 * The camera tracks the vehicle: the stack re-centres on what is still
 * flying, and pulls back as it climbs.
 */

export const SATURN_URL = "/request-for-winners/saturn-v.glb";

/** Piecewise-linear keyframes: value at p between the given stops (clamped). */
function key(p: number, at: readonly number[], v: readonly number[]): number {
  if (p <= at[0]) return v[0];
  for (let i = 1; i < at.length; i++) {
    if (p <= at[i]) {
      const t = (p - at[i - 1]) / (at[i] - at[i - 1]);
      return v[i - 1] + (v[i] - v[i - 1]) * t;
    }
  }
  return v[v.length - 1];
}

const ease = (t: number) => t * t * (3 - 2 * t);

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
const STACK_H = 123.9;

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

type PlumeHandle = { set: (on: number, widen: number, time: number) => void };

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
      set(on, widen, time) {
        if (!group.current) return;
        group.current.visible = on > 0.001;
        group.current.scale.y = 0.15 + 0.85 * on;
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

/* ------------------------------ vehicle ------------------------------ */

type PartState = { y: number; x: number; rot: number; opacity: number };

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
 * (scroll). The Next Decade goes on stage 1: the contest they won is the
 * first stage, and it falls away. PassionSeed goes on the third stage, the
 * part that reaches orbit; it is turned a quarter so it stands upright once
 * the rocket lies nose-right in orbit. phi -0.31 cancels the roll program,
 * so after the roll each faces the camera.
 */
const STICKERS = [
  {
    id: "next-decade",
    group: "stage1" as Group,
    url: "/hackathon/elemental/press/the-next-decade-light.png",
    imageAspect: 4096 / 1636,
    turn: false,
    radius: 5.09,
    phi: -0.31,
    width: 8.2,
    y: 36,
    at: [0.13, 0.16] as [number, number],
  },
  {
    id: "passionseed",
    group: "upper" as Group,
    url: "/passion-seed-logo.png",
    imageAspect: 1,
    turn: true,
    radius: 3.35,
    phi: -0.31,
    width: 5.4,
    y: 88.2,
    at: [0.15, 0.18] as [number, number],
  },
];

function useStickers() {
  return useMemo(
    () =>
      STICKERS.map((spec) => {
        const sticker = logoSticker(spec.url, spec.imageAspect, spec.turn);
        return {
          ...spec,
          geometry: stickerGeometry(spec.radius, spec.phi, spec.width, spec.width / sticker.aspect),
          material: holoMaterial(sticker),
        };
      }),
    [],
  );
}

function Saturn({
  progress,
  labels,
  labelEls,
}: {
  progress: MotionValue<number>;
  labels: LabelSpec[];
  labelEls: React.RefObject<(HTMLElement | null)[]>;
}) {
  const { scene } = useGLTF(SATURN_URL);
  const stickers = useStickers();

  // One private copy with its own materials, so fading a stage never touches the cache.
  const parts = useMemo(() => {
    const root = scene.clone(true);
    root.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (mesh.isMesh) mesh.material = (mesh.material as THREE.Material).clone();
    });
    // Sculta models Z-up; glTF is Y-up. Turn it upright if the exporter kept Z.
    const size = new THREE.Box3().setFromObject(root).getSize(new THREE.Vector3());
    if (size.z > size.y) root.rotation.x = -Math.PI / 2;
    root.updateMatrixWorld(true);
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
  }, [scene]);

  const vehicle = useRef<THREE.Group>(null);
  const track = useRef<THREE.Group>(null);
  const wrap = {
    stage1: useRef<THREE.Group>(null),
    interstage: useRef<THREE.Group>(null),
    stage2: useRef<THREE.Group>(null),
    upper: useRef<THREE.Group>(null),
    tower: useRef<THREE.Group>(null),
  };
  const f1 = useRef<PlumeHandle>(null);
  const j2a = useRef<PlumeHandle>(null);
  const j2b = useRef<PlumeHandle>(null);
  const ring = useRef<THREE.Mesh>(null);
  const ringMat = useRingMaterial();
  const engineLight = useRef<THREE.PointLight>(null);
  const ambient = useRef<THREE.AmbientLight>(null);

  useLayoutEffect(() => {
    for (const g of Object.keys(parts) as Group[]) setOpacity(parts[g], 0);
  }, [parts]);

  const anchor = useMemo(() => new THREE.Vector3(), []);

  useFrame((state) => {
    const p = progress.get();
    const time = state.clock.elapsedTime;
    const { viewport, size } = state;
    const wide = size.width >= 1024;

    // Framing: the stack fills 70% of the screen height on wide screens, 42% on phones.
    const baseScale = ((wide ? 0.7 : 0.42) * viewport.height) / STACK_H;
    const pull = key(p, [0.23, 0.56, 0.87, 0.97], [1, 0.82, 0.72, 1.35]);
    const v = vehicle.current;
    if (v) {
      v.scale.setScalar(baseScale * pull);
      const lift = key(p, [0.2, 0.3], [0, 0.1]) * viewport.height;
      const coast = key(p, [0.95, 1], [0, 0.08]) * viewport.width;
      v.position.set((wide ? 0.24 * viewport.width : 0) + coast, (wide ? -0.02 : -0.2) * viewport.height + lift, 0);
      // Pitch-over (gravity turn), downrange to the right.
      v.rotation.z = -THREE.MathUtils.degToRad(key(p, [0.2, 0.23, 0.35, 0.56, 0.87, 1], [0, 0, 15, 50, 85, 85]));
    }
    // The camera follows what is still flying: re-centre on the remaining stack.
    // Right after clearing the tower the vehicle rolls to its flight azimuth (Apollo 11: 18 degrees).
    if (track.current) {
      track.current.position.y = -key(p, [0.56, 0.64, 0.875, 0.93], [STACK_H / 2, 83, 83, 94]);
      track.current.rotation.y = key(p, [0.21, 0.27], [0, 0.31]);
    }

    // Assembly from the bottom up, then each stage's fate.
    const states: Record<Group, PartState> = {
      stage1: {
        y: key(p, [0, 0.07], [-40, 0]) - 90 * ease(key(p, [0.56, 0.75], [0, 1])),
        x: 0,
        rot: 25 * ease(key(p, [0.58, 0.75], [0, 1])),
        opacity: Math.min(key(p, [0, 0.05], [0, 1]), key(p, [0.66, 0.75], [1, 0])),
      },
      interstage: {
        y: key(p, [0.03, 0.08], [40, 0]) - 70 * ease(key(p, [0.61, 0.75], [0, 1])),
        x: 0,
        rot: -20 * ease(key(p, [0.61, 0.75], [0, 1])),
        opacity: Math.min(key(p, [0.03, 0.07], [0, 1]), key(p, [0.68, 0.75], [1, 0])),
      },
      stage2: {
        y: key(p, [0.04, 0.1], [60, 0]) - 80 * ease(key(p, [0.875, 0.97], [0, 1])),
        x: 0,
        rot: 25 * ease(key(p, [0.88, 0.97], [0, 1])),
        opacity: Math.min(key(p, [0.04, 0.08], [0, 1]), key(p, [0.92, 0.97], [1, 0])),
      },
      upper: {
        y: key(p, [0.08, 0.14], [70, 0]),
        x: 0,
        rot: 0,
        opacity: key(p, [0.08, 0.12], [0, 1]),
      },
      tower: {
        y: key(p, [0.11, 0.16], [60, 0]) + 60 * ease(key(p, [0.63, 0.72], [0, 1])),
        x: 12 * ease(key(p, [0.63, 0.72], [0, 1])),
        rot: -15 * ease(key(p, [0.63, 0.72], [0, 1])),
        opacity: Math.min(key(p, [0.11, 0.15], [0, 1]), key(p, [0.66, 0.72], [1, 0])),
      },
    };
    for (const g of Object.keys(states) as Group[]) {
      const w = wrap[g].current;
      if (!w) continue;
      const s = states[g];
      w.position.set(s.x, mid(g) + s.y, 0);
      w.rotation.z = -THREE.MathUtils.degToRad(s.rot);
      setOpacity(parts[g], s.opacity);
    }

    // Holo stickers: pressed on during assembly, shimmering after, leaving with their stage.
    for (const sticker of stickers) {
      const u = sticker.material.uniforms;
      u.uReveal.value = ease(key(p, sticker.at, [0, 1]));
      u.uOpacity.value = states[sticker.group].opacity;
      u.uTime.value = time;
    }

    // Engines.
    const f1On = Math.min(key(p, [0.18, 0.21], [0, 1]), key(p, [0.545, 0.555], [1, 0]));
    f1.current?.set(f1On, key(p, [0.24, 0.55], [1, 1.6]), time);
    j2a.current?.set(Math.min(key(p, [0.57, 0.59], [0, 1]), key(p, [0.865, 0.875], [1, 0])), 1.4, time);
    j2b.current?.set(Math.min(key(p, [0.88, 0.9], [0, 1]), key(p, [0.945, 0.955], [1, 0])), 1.3, time);
    if (engineLight.current) engineLight.current.intensity = 900 * f1On * (0.9 + 0.1 * Math.sin(time * 31));
    if (ambient.current) ambient.current.intensity = key(p, [0.2, 0.6], [0.55, 0.12]);

    // The separation flash travels rearward, keeping its size.
    if (ring.current) {
      ring.current.position.y = 42.1 - 20 * key(p, [0.565, 0.69], [0, 1]);
      ringMat.uniforms.uOpacity.value = key(p, [0.565, 0.58, 0.69], [0, 1, 0]);
      ring.current.visible = ringMat.uniforms.uOpacity.value > 0.01;
    }

    // Part labels while the team stacks it: each anchored at its part's silhouette, projected to the screen.
    const labelOpacity = key(p, [0.12, 0.16, 0.2, 0.24], [0, 1, 1, 0]);
    const els = labelEls.current ?? [];
    labels.forEach((label, i) => {
      const el = els[i];
      if (!el) return;
      el.style.opacity = String(labelOpacity);
      if (labelOpacity <= 0 || !track.current) return;
      anchor.set(label.radius, label.y, 0);
      track.current.localToWorld(anchor);
      anchor.project(state.camera);
      const x = ((anchor.x + 1) / 2) * size.width;
      const y = ((1 - anchor.y) / 2) * size.height;
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translateY(-50%)`;
    });
  });

  const holder = (g: Group, extra?: React.ReactNode) => (
    <group ref={wrap[g]}>
      <primitive object={parts[g]} position={[0, -mid(g), 0]} />
      {stickers
        .filter((sticker) => sticker.group === g)
        .map((sticker) => (
          <mesh
            key={sticker.id}
            geometry={sticker.geometry}
            material={sticker.material}
            position={[0, sticker.y - mid(g), 0]}
            renderOrder={4}
          />
        ))}
      {extra}
    </group>
  );

  return (
    <group ref={vehicle}>
      <group ref={track}>
        {holder(
          "stage1",
          <group position={[0, -mid("stage1"), 0]}>
            <Plume y={0} radius={5.4} length={38} outer={F1_OUTER} core={F1_CORE} collar plumeRef={f1} />
            <pointLight ref={engineLight} position={[0, -4, 6]} color="#ffb060" intensity={0} distance={70} decay={1.6} />
          </group>,
        )}
        {holder("interstage")}
        {holder(
          "stage2",
          <group position={[0, -mid("stage2"), 0]}>
            <Plume y={44.4} radius={3.3} length={30} outer={J2_OUTER} core={J2_CORE} plumeRef={j2a} />
          </group>,
        )}
        {holder(
          "upper",
          <group position={[0, -mid("upper"), 0]}>
            <Plume y={74.9} radius={1.1} length={22} outer={J2_OUTER} core={J2_CORE} plumeRef={j2b} />
          </group>,
        )}
        {holder("tower")}
        <mesh ref={ring} material={ringMat} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
          <ringGeometry args={[4.6, 9.2, 72, 1]} />
        </mesh>

      </group>
      <ambientLight ref={ambient} intensity={0.55} />
    </group>
  );
}

/**
 * The canvas: transparent over the page's sky and stars. It only draws while
 * the launch section is on screen (`active`).
 */
export function SaturnScene({
  progress,
  active,
  labels,
  labelEls,
}: {
  progress: MotionValue<number>;
  active: boolean;
  labels: LabelSpec[];
  /** Plain DOM labels the scene positions each frame (one per entry in `labels`). */
  labelEls: React.RefObject<(HTMLElement | null)[]>;
}) {
  return (
    <Canvas
      className="!absolute inset-0"
      frameloop={active ? "always" : "never"}
      dpr={[1, 1.75]}
      gl={{ alpha: true, antialias: true, powerPreference: "high-performance" }}
      camera={{ fov: 26, position: [0, 0, 420], near: 1, far: 2000 }}
      style={{ pointerEvents: "none" }}
    >
      <Sky progress={progress} />
      {/* Sunlight from the upper left (where the sky draws the sun), a cool rim from behind. */}
      <directionalLight position={[-60, 80, 120]} intensity={2.6} color="#fff6ea" />
      <directionalLight position={[80, -30, -60]} intensity={0.9} color="#9cbcff" />
      <Saturn progress={progress} labels={labels} labelEls={labelEls} />
      <Sky progress={progress} front />
    </Canvas>
  );
}

useGLTF.preload(SATURN_URL);
