import { useMemo } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { useFBO } from "@react-three/drei";
import * as THREE from "three";
import type { MotionValue } from "framer-motion";

import { ATM, ATM_GLSL, HALF_FLOAT_OK, updateAtmosphere, VIEW } from "./atmosphere";

/**
 * The world beyond the rocket, as one full-screen shader that casts a ray per
 * pixel from the real camera (./atmosphere.ts has the physics):
 *   - behind: sky with the sun's disc and glare, stars once the air is thin,
 *     the planet (scrub, marsh, coast, ocean with the sun's glint) with cloud
 *     shadows and haze, and the cumulus deck
 *   - front: the part of the deck between the camera and the rocket, drawn
 *     over it while they climb through, then the lens: vignette and grain
 * Because rays come from the camera, the horizon, the clouds and the sun stay
 * put in the world while the camera moves.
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
  ${ATM_GLSL}
  uniform mat4 uProjInv;
  uniform mat4 uCamWorld;
  uniform vec2 uRes;
  uniform float uSplit;
  uniform int uSteps;
  uniform float uFront;
  uniform float uFrontClouds;
  varying vec2 vUv;

  vec3 rayDir() {
    vec4 v = uProjInv * vec4(vUv * 2.0 - 1.0, 1.0, 1.0);
    return normalize(mat3(uCamWorld) * (v.xyz / v.w));
  }

  float stars(vec3 d) {
    vec3 s = d * 380.0;
    vec3 c = floor(s);
    float h = a_hash(c.xy + c.z * 37.17);
    return step(0.9974, h) * smoothstep(0.36, 0.0, length(fract(s) - 0.5)) * (0.3 + 0.7 * a_hash(c.yz + 3.1));
  }

  void main() {
    vec3 d = rayDir();
    // Interleaved gradient noise: a fixed, even dither for the cloud march (no crawling stipple).
    float jitter = 0.3 + 0.4 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));

    if (uFront > 0.5) {
      // The near stretch of the deck, premultiplied and linear: the lens pass tone-maps and composites it.
      gl_FragColor = uFrontClouds > 0.5 ? a_clouds(uCam, d, 0.5, uSplit, uSteps, jitter) : vec4(0.0);
      return;
    }

    vec3 col;
    float tg = a_hitGround(d);
    if (tg > 0.0) {
      vec3 P = uCam + d * tg;
      float fp = tg * uPixAng / max(-d.y, 0.02);
      vec4 ter = a_terrain(P.xz, fp);
      float shade = 1.0 - 0.72 * a_cloudShadow(P.xz);
      vec3 sun = uSunCol * max(uSunDir.y, 0.0) / 3.14159 * shade;
      vec3 land = ter.rgb * (sun + uSkyAmb);
      col = land;
      // Water: dark, mirroring the sky, with the sun's glint spreading as the waves blur with distance (only where there is water).
      if (ter.a > 0.002) {
      vec2 wv = vec2(a_fbm(P.xz / 11.0 + uTime * 0.05, fp / 11.0, 3), a_fbm(P.xz / 11.0 + 5.3 - uTime * 0.04, fp / 11.0, 3)) - 0.5;
      vec3 n = normalize(vec3(wv.x * 0.3, 1.0, wv.y * 0.3));
      vec3 rd = reflect(d, n);
      rd.y = abs(rd.y);
      float fres = 0.02 + 0.98 * pow(1.0 - max(dot(-d, n), 0.0), 5.0);
      float rough = smoothstep(0.5, 60.0, fp);
      float spec = pow(max(dot(rd, uSunDir), 0.0), mix(1200.0, 30.0, rough)) * mix(80.0, 2.5, rough) * shade;
      vec3 sea = vec3(0.006, 0.026, 0.04) * (sun + uSkyAmb) * 2.0 + (a_sky(rd) + uSunCol * spec) * fres;
      col = mix(land, sea, ter.a);
      }
      col = a_air(col, tg, d);
    } else {
      col = a_sky(d);
      float mu = dot(d, uSunDir);
      col += uSunCol * 30.0 * smoothstep(0.99996, 0.999988, mu);
      col += vec3(0.9, 0.95, 1.0) * 1.6 * stars(d) * smoothstep(0.55, 0.97, 1.0 - exp(-uAlt / 8000.0));
    }
    vec4 cl = a_clouds(uCam, d, uSplit, tg > 0.0 ? tg : 1e9, uSteps, jitter);
    col = col * (1.0 - cl.a) + cl.rgb;
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

/** Where the front pass starts drawing the deck: the camera is within this of it (metres). */
const NEAR_DECK = 400;

/** The sky is soft, so it is ray-marched at a fraction of the screen's pixels and upscaled: about 4x less work. */
const SKY_SCALE_WIDE = 0.5;
const SKY_SCALE_PHONE = 0.42;

const SHOW_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.9999, 1.0);
  }
`;
const SHOW_FRAG = /* glsl */ `
  uniform sampler2D tSky;
  varying vec2 vUv;
  void main() {
    gl_FragColor = vec4(texture2D(tSky, vUv).rgb, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

/** The lens over everything: the near clouds (from their small target), a soft vignette, and grain. */
const LENS_FRAG = /* glsl */ `
  uniform sampler2D tFront;
  uniform float uHasFront;
  uniform vec2 uRes;
  uniform float uTime;
  varying vec2 vUv;
  float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  void main() {
    vec4 cl = uHasFront > 0.5 ? texture2D(tFront, vUv) : vec4(0.0);
    gl_FragColor = vec4(cl.a > 0.001 ? cl.rgb / cl.a : vec3(0.0), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    vec2 q = vUv - 0.5;
    q.x *= uRes.x / max(uRes.y, 1.0);
    float g = hash(gl_FragCoord.xy * 1.37 + fract(uTime * 7.3) * 91.0) - 0.5;
    float v = (1.0 - 0.3 * pow(clamp(length(q) * 1.05, 0.0, 1.0), 2.2)) * (1.0 + min(g, 0.0) * 0.06);
    // Premultiplied out: darkening goes through alpha, the grain's bright half is added.
    gl_FragColor = vec4(gl_FragColor.rgb * cl.a + max(g, 0.0) * 0.03, 1.0 - (1.0 - cl.a) * v);
  }
`;

function useSkyMaterial(front: boolean) {
  return useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: VERT,
        fragmentShader: FRAG,
        uniforms: {
          ...ATM,
          uProjInv: { value: new THREE.Matrix4() },
          uCamWorld: { value: new THREE.Matrix4() },
          uRes: { value: new THREE.Vector2(1, 1) },
          uSplit: { value: 0 },
          uSteps: { value: 10 },
          uFront: { value: front ? 1 : 0 },
          uFrontClouds: { value: 0 },
        },
        depthTest: false,
        depthWrite: false,
      }),
    [front],
  );
}

/** Per-frame uniforms shared by both passes. */
function updateSky(material: THREE.ShaderMaterial, camera: THREE.PerspectiveCamera, width: number, height: number) {
  const u = material.uniforms;
  u.uProjInv.value.copy(camera.projectionMatrixInverse);
  u.uCamWorld.value.copy(camera.matrixWorld);
  u.uRes.value.set(width, height);
  u.uSteps.value = width >= 1024 ? 10 : 6;
  // While the camera is in or near the deck, the stretch in front of the rocket is drawn over it.
  const alt = ATM.uAlt.value;
  const subject = VIEW.subject;
  const near = alt > ATM.uCloudBase.value - subject - NEAR_DECK && alt < ATM.uCloudTop.value + subject + NEAR_DECK;
  u.uFrontClouds.value = near ? 1 : 0;
  u.uSplit.value = near ? subject : 0;
  return near;
}

/** A full-screen quad in its own scene, for drawing a pass into a small target. */
function useOffscreen(material: THREE.ShaderMaterial) {
  return useMemo(() => {
    const scene = new THREE.Scene();
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
    quad.frustumCulled = false;
    scene.add(quad);
    return scene;
  }, [material]);
}

/**
 * The world around the rocket, ray-marched at a fraction of the screen's
 * pixels into small linear (HDR) targets, then shown full screen with the
 * scene's tone mapping: the world behind everything, and in front the near
 * clouds plus the lens (vignette and grain) at full resolution.
 */
export function Sky({ progress }: { progress: MotionValue<number> }) {
  const back = useSkyMaterial(false);
  const front = useSkyMaterial(true);
  const { size, viewport } = useThree();
  const scale = size.width >= 1024 ? SKY_SCALE_WIDE : SKY_SCALE_PHONE;
  const w = Math.max(1, Math.round(size.width * viewport.dpr * scale));
  const h = Math.max(1, Math.round(size.height * viewport.dpr * scale));
  const settings = { type: HALF_FLOAT_OK ? THREE.HalfFloatType : THREE.UnsignedByteType, depthBuffer: false, stencilBuffer: false };
  const backTarget = useFBO(w, h, settings);
  const frontTarget = useFBO(w, h, settings);
  const backScene = useOffscreen(back);
  const frontScene = useOffscreen(front);
  const show = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: SHOW_VERT,
        fragmentShader: SHOW_FRAG,
        uniforms: { tSky: { value: null } },
        depthTest: true,
        depthWrite: false,
      }),
    [],
  );
  const lens = useMemo(() => {
    const m = new THREE.ShaderMaterial({
      vertexShader: SHOW_VERT,
      fragmentShader: LENS_FRAG,
      uniforms: { tFront: { value: null }, uHasFront: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) }, uTime: { value: 0 } },
      depthTest: false,
      depthWrite: false,
      transparent: true,
    });
    // Premultiplied: src + dst * (1 - srcAlpha), so the vignette can darken and the grain can brighten.
    m.blending = THREE.CustomBlending;
    m.blendSrc = THREE.OneFactor;
    m.blendDst = THREE.OneMinusSrcAlphaFactor;
    return m;
  }, []);

  useFrame((state) => {
    const p = progress.get();
    const camera = state.camera as THREE.PerspectiveCamera;
    camera.updateMatrixWorld();
    updateAtmosphere(p, camera, state.size.height * scale, state.clock.elapsedTime);
    updateSky(back, camera, state.size.width, state.size.height);
    const near = updateSky(front, camera, state.size.width, state.size.height);
    const gl = state.gl;
    const previous = gl.getRenderTarget();
    gl.setRenderTarget(backTarget);
    gl.render(backScene, camera);
    if (near) {
      gl.setRenderTarget(frontTarget);
      gl.render(frontScene, camera);
    }
    gl.setRenderTarget(previous);
    show.uniforms.tSky.value = backTarget.texture;
    lens.uniforms.tFront.value = frontTarget.texture;
    lens.uniforms.uHasFront.value = near ? 1 : 0;
    lens.uniforms.uRes.value.set(state.size.width, state.size.height);
    lens.uniforms.uTime.value = state.clock.elapsedTime;
  });

  return (
    <>
      <mesh material={show} frustumCulled={false} renderOrder={10}>
        <planeGeometry args={[2, 2]} />
      </mesh>
      <mesh material={lens} frustumCulled={false} renderOrder={50}>
        <planeGeometry args={[2, 2]} />
      </mesh>
    </>
  );
}
