import { useImperativeHandle, useLayoutEffect, useMemo, useRef, type Ref } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import type { MotionValue } from "framer-motion";

import { cameraAt, flightPos, key as fkey, LIFTOFF, releasedMatrix, vehicleMatrix, wobble } from "./flightRig";
import { holoMaterial, logoSticker, stickerGeometry } from "./holoStickers";
import { addSurfaceDetail, surfaceFor } from "./surfaceDetail";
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
const PSEED_FRAMES = ["idle", "talk", "blink", "flick", "wink", "cheer"] as const;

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


/* ------------------------------ ground and smoke ------------------------------ */

/** The ground: concrete around the pad, scrub beyond, hazing into the horizon with distance. */
function useGroundMaterial() {
  return useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: /* glsl */ `
          varying vec3 vW;
          void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }
        `,
        fragmentShader: /* glsl */ `
          varying vec3 vW;
          float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
          float noise(vec2 p) {
            vec2 i = floor(p); vec2 f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
            return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
          }
          void main() {
            float r = length(vW.xz);
            float n = noise(vW.xz * 0.02) * 0.6 + noise(vW.xz * 0.11) * 0.4;
            vec3 concrete = vec3(0.30, 0.31, 0.32) * (0.9 + 0.15 * n);
            vec3 scrub = mix(vec3(0.13, 0.17, 0.12), vec3(0.2, 0.22, 0.15), n);
            vec3 col = mix(concrete, scrub, smoothstep(70.0, 110.0, r));
            float d = length(vW - cameraPosition);
            col = mix(col, vec3(0.58, 0.74, 0.95), smoothstep(500.0, 8000.0, d) * 0.9);
            gl_FragColor = vec4(col, 1.0);
          }
        `,
      }),
    [],
  );
}

/** A soft puff, drawn once on a canvas, for the pad's steam and exhaust cloud. */
function usePuffTexture() {
  return useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const ctx = c.getContext("2d")!;
    for (let i = 0; i < 14; i++) {
      const x = 64 + Math.cos(i * 2.4) * 18 * ((i % 3) / 2);
      const y = 64 + Math.sin(i * 2.4) * 18 * ((i % 3) / 2);
      const g = ctx.createRadialGradient(x, y, 0, x, y, 40 - (i % 4) * 4);
      g.addColorStop(0, "rgba(255,255,255,0.35)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 128, 128);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);
}

const PUFFS = Array.from({ length: 46 }, (_, i) => {
  // Most of the steam leaves sideways along the flame trench (x), some rolls out all round.
  const trench = i % 3 !== 0;
  const side = i % 2 === 0 ? 0 : Math.PI;
  const angle = trench ? side + ((i * 0.618) % 1 - 0.5) * 0.7 : (i * 2.399) % (Math.PI * 2);
  return { angle, delay: (i % 9) * 0.006, reach: 60 + ((i * 37) % 70), rise: 6 + ((i * 13) % 30), grow: 26 + ((i * 7) % 40) };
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
      const size = 12 + puff.grow * out;
      sprite.scale.set(size, size, 1);
      (sprite.material as THREE.SpriteMaterial).opacity = Math.min(1, life * 8) * Math.pow(1 - life, 1.1) * 0.9;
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
          <spriteMaterial map={texture} color="#e9edf2" transparent depthWrite={false} opacity={0} />
        </sprite>
      ))}
    </>
  );
}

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
    url: "/hackathon/elemental/press/the-next-decade-light.png",
    imageAspect: 4096 / 1636,
    turn: false,
    radius: 5.09,
    phi: -0.31,
    width: 8.2,
    y: 36,
    at: [0.122, 0.138] as [number, number],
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
    at: [0.142, 0.156] as [number, number],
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

/* ------------------------------ crew ------------------------------ */

/**
 * The crew: P'Seed (public/brand/pseed), pixel art, so nearest-neighbour
 * filtering and no smoothing. Each stands as a billboard; `cheer` is the
 * scroll range where they cheer instead of idling.
 */
type CrewMember = { pos: [number, number, number]; size: number; cheer: [number, number]; phase: number };

function crewList(): CrewMember[] {
  const crew: CrewMember[] = [
    // On the swing arms, pressing the stickers on.
    { pos: [-9.5, 36.6, 4], size: 4.4, cheer: [0.138, 0.2], phase: 0.2 },
    { pos: [-7.5, 95.8, 3], size: 4, cheer: [0.156, 0.2], phase: 1.1 },
    // On the launcher deck while the stack goes up.
    { pos: [-24, 0, 14], size: 5.5, cheer: [0.17, 0.2], phase: 0.6 },
    { pos: [16, 0, 15], size: 5.5, cheer: [0.17, 0.2], phase: 1.7 },
    { pos: [26, 0, -4], size: 5.5, cheer: [0.17, 0.2], phase: 2.4 },
  ];
  // The crowd at the lift-off viewpoint: between the shot-2 camera and the pad, on the ground.
  const shot = cameraAt(0.2);
  const az = THREE.MathUtils.degToRad(shot.az);
  const cam = new THREE.Vector3(Math.sin(az), 0, Math.cos(az)).multiplyScalar(shot.dist * Math.cos(THREE.MathUtils.degToRad(shot.el)));
  const side = new THREE.Vector3(Math.cos(az), 0, -Math.sin(az));
  for (let i = 0; i < 11; i++) {
    const along = 0.8 + 0.035 * (i % 4) + (i > 6 ? 0.03 : 0);
    const spread = (i - 5) * 9 + (i % 2 ? 3 : -2);
    const at = cam.clone().multiplyScalar(along).add(side.clone().multiplyScalar(spread));
    crew.push({ pos: [at.x, -7.6, at.z], size: 7 + (i % 3), cheer: [0.19, 0.3], phase: i * 0.37 });
  }
  return crew;
}

function usePseedTextures() {
  return useMemo(() => {
    const loader = new THREE.TextureLoader();
    return PSEED_FRAMES.map((frame) => {
      const t = loader.load(`/brand/pseed/pseed-${frame}.png`);
      t.magFilter = THREE.NearestFilter;
      t.minFilter = THREE.NearestFilter;
      t.generateMipmaps = false;
      t.colorSpace = THREE.SRGBColorSpace;
      return t;
    });
  }, []);
}

/** Which frame a crew member shows: idle, flick and a blink while waiting; cheer and wink while cheering. */
function pseedFrame(time: number, p: number, member: CrewMember): number {
  const cheering = p >= member.cheer[0] && p <= member.cheer[1];
  const beat = Math.floor((time + member.phase) * (cheering ? 5 : 2.2));
  if (cheering) return beat % 2 === 0 ? 5 : 4;
  return [0, 3, 0, 3, 2][beat % 5];
}

/* ------------------------------ vehicle ------------------------------ */

/** Exhaust soot on the hull and the deck, raised after ignition (shared by every textured material). */
const SOOT = { value: 0 };

function useCleanClone(url: string) {
  const { scene } = useGLTF(url);
  return useMemo(() => {
    const root = scene.clone(true);
    root.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (!mesh.isMesh) return;
      const material = (mesh.material as THREE.MeshStandardMaterial).clone();
      addSurfaceDetail(material, surfaceFor(material.name), SOOT);
      mesh.material = material;
    });
    // Sculta models Z-up; glTF is Y-up. Turn it upright if the exporter kept Z.
    const size = new THREE.Box3().setFromObject(root).getSize(new THREE.Vector3());
    if (size.z > size.y * 1.05) root.rotation.x = -Math.PI / 2;
    root.updateMatrixWorld(true);
    return root;
  }, [scene, url]);
}

/** When each part leaves, and how it moves away (see releasedMatrix). */
const RELEASE: Partial<Record<Group, { at: number; keep: number; push: number; tumble: number; side?: number; fade: [number, number] }>> = {
  stage1: { at: 0.56, keep: 0.93, push: -420, tumble: 0.45, fade: [0.7, 0.8] },
  interstage: { at: 0.61, keep: 0.94, push: -300, tumble: -0.6, side: 120, fade: [0.68, 0.76] },
  tower: { at: 0.63, keep: 1.04, push: 900, tumble: -0.5, side: -160, fade: [0.68, 0.74] },
  stage2: { at: 0.875, keep: 0.95, push: -380, tumble: 0.4, fade: [0.95, 0.99] },
};

/** While stacking: how far above (or below) its place each part hangs, and its fade-in. */
const STACK_IN: Record<Group, { from: number; at: [number, number] }> = {
  stage1: { from: -30, at: [0, 0.05] },
  interstage: { from: 40, at: [0.035, 0.065] },
  stage2: { from: 55, at: [0.045, 0.085] },
  upper: { from: 60, at: [0.075, 0.11] },
  tower: { from: 45, at: [0.1, 0.12] },
};

function Saturn({
  progress,
  labels,
  labelEls,
}: {
  progress: MotionValue<number>;
  labels: LabelSpec[];
  labelEls: React.RefObject<(HTMLElement | null)[]>;
}) {
  const root = useCleanClone(SATURN_URL);
  const pad = useCleanClone(PAD_URL);
  const stickers = useStickers();
  const pseed = usePseedTextures();
  const crew = useMemo(() => crewList(), []);
  const ground = useGroundMaterial();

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

    // Vehicle on its path.
    vehicleMatrix(p, m.v);
    veh.matrix.copy(m.v);
    veh.matrixWorldNeedsUpdate = true;
    m.inv.copy(m.v).invert();

    // Each part: lowered into place while stacking, then flying with the stack, then on its own.
    for (const g of Object.keys(wrap) as Group[]) {
      const w = wrap[g].current;
      if (!w) continue;
      const rel = RELEASE[g];
      const stackIn = STACK_IN[g];
      let opacity = fkey(p, stackIn.at, [0, 1]);
      if (rel && p > rel.at) {
        releasedMatrix(p, rel.at, mid(g), rel, m.rel);
        w.matrix.copy(m.inv).multiply(m.rel);
        opacity = Math.min(opacity, fkey(p, rel.fade, [1, 0]));
      } else {
        const t = fkey(p, stackIn.at, [1, 0]);
        w.matrix.makeTranslation(0, stackIn.from * t * t, 0);
      }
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
    f1.current?.set(f1On, fkey(p, [0.24, 0.55], [1, 1.7]), time);
    j2a.current?.set(Math.min(fkey(p, [0.57, 0.585], [0, 1]), fkey(p, [0.866, 0.874], [1, 0])), 1.5, time);
    j2b.current?.set(Math.min(fkey(p, [0.882, 0.895], [0, 1]), fkey(p, [0.945, 0.953], [1, 0])), 1.4, time);
    if (engineLight.current) engineLight.current.intensity = 1400 * f1On * (0.88 + 0.12 * Math.sin(time * 31));
    if (ambient.current) ambient.current.intensity = fkey(p, [0.2, 0.6], [0.6, 0.14]);
    SOOT.value = fkey(p, [0.185, 0.3], [0, 1]);

    // The separation flash travels rearward, keeping its size.
    if (ring.current) {
      ring.current.position.y = 42.1 - 20 * fkey(p, [0.565, 0.69], [0, 1]);
      ringMat.uniforms.uOpacity.value = fkey(p, [0.565, 0.58, 0.69], [0, 1, 0]);
      ring.current.visible = ringMat.uniforms.uOpacity.value > 0.01;
    }

    // Crew frames.
    crew.forEach((member, i) => {
      const sprite = crewRefs.current[i];
      if (!sprite) return;
      (sprite.material as THREE.SpriteMaterial).map = pseed[pseedFrame(time, p, member)];
    });

    // Camera: aim at a point up the stack, orbit it by azimuth/elevation/distance.
    const shot = cameraAt(p);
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

  const holder = (g: Group, extra?: React.ReactNode) => (
    <group ref={wrap[g]} matrixAutoUpdate={false}>
      <primitive object={parts[g]} />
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
      {/* The pad and the ground. */}
      <primitive object={pad} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -7.6, 0]} material={ground}>
        <circleGeometry args={[9000, 64]} />
      </mesh>
      <PadSmoke progress={progress} />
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
          <spriteMaterial map={pseed[0]} transparent alphaTest={0.5} />
        </sprite>
      ))}

      <group ref={vehicle} matrixAutoUpdate={false}>
        {holder(
          "stage1",
          <>
            <Plume y={0} radius={5.4} length={42} outer={F1_OUTER} core={F1_CORE} collar plumeRef={f1} />
            <pointLight ref={engineLight} position={[0, -6, 8]} color="#ffb060" intensity={0} distance={140} decay={1.4} />
          </>,
        )}
        {holder("interstage")}
        {holder("stage2", <Plume y={44.4} radius={3.3} length={34} outer={J2_OUTER} core={J2_CORE} plumeRef={j2a} />)}
        {holder("upper", <Plume y={74.9} radius={1.1} length={24} outer={J2_OUTER} core={J2_CORE} plumeRef={j2b} />)}
        {holder("tower")}
        <mesh ref={ring} material={ringMat} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
          <ringGeometry args={[4.6, 9.2, 72, 1]} />
        </mesh>
      </group>
      <ambientLight ref={ambient} intensity={0.6} />
    </>
  );
}

/**
 * The canvas. It only draws while the launch section is on screen (`active`).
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
      dpr={[1, 1.6]}
      gl={{ alpha: true, antialias: true, powerPreference: "high-performance" }}
      camera={{ fov: 34, position: [0, 40, 300], near: 1, far: 120000 }}
      style={{ pointerEvents: "none" }}
    >
      <Sky progress={progress} />
      {/* Sunlight from the upper left (where the sky draws the sun), a cool rim from behind. */}
      <directionalLight position={[-600, 800, 1200]} intensity={2.6} color="#fff6ea" />
      <directionalLight position={[800, -300, -600]} intensity={0.9} color="#9cbcff" />
      <Saturn progress={progress} labels={labels} labelEls={labelEls} />
      <Sky progress={progress} front />
    </Canvas>
  );
}

useGLTF.preload(SATURN_URL);
useGLTF.preload(PAD_URL);
