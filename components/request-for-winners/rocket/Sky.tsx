import { useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { MotionValue } from "framer-motion";

import { ATM, ATM_GLSL, updateAtmosphere } from "./atmosphere";
import { cameraAt } from "./flightRig";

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
    float jitter = a_hash(gl_FragCoord.xy + fract(uTime * 3.7) * 61.0);

    if (uFront > 0.5) {
      vec4 cl = uFrontClouds > 0.5 ? a_clouds(uCam, d, 0.5, uSplit, uSteps, jitter) : vec4(0.0);
      gl_FragColor = vec4(cl.a > 0.001 ? cl.rgb / cl.a : vec3(0.0), 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      // Lens: a soft vignette, and grain (darkening through alpha, brightening added).
      vec2 q = vUv - 0.5;
      q.x *= uRes.x / max(uRes.y, 1.0);
      float g = a_hash(gl_FragCoord.xy * 1.37 + fract(uTime * 7.3) * 91.0) - 0.5;
      float v = (1.0 - 0.3 * pow(clamp(length(q) * 1.05, 0.0, 1.0), 2.2)) * (1.0 + min(g, 0.0) * 0.06);
      float a = cl.a;
      gl_FragColor = vec4(gl_FragColor.rgb * a + max(g, 0.0) * 0.03, 1.0 - (1.0 - a) * v);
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
      // Water: dark, mirroring the sky, with the sun's glint spreading as the waves blur with distance.
      vec2 wv = vec2(a_fbm(P.xz / 11.0 + uTime * 0.05, fp / 11.0, 3), a_fbm(P.xz / 11.0 + 5.3 - uTime * 0.04, fp / 11.0, 3)) - 0.5;
      vec3 n = normalize(vec3(wv.x * 0.3, 1.0, wv.y * 0.3));
      vec3 rd = reflect(d, n);
      rd.y = abs(rd.y);
      float fres = 0.02 + 0.98 * pow(1.0 - max(dot(-d, n), 0.0), 5.0);
      float rough = smoothstep(0.5, 60.0, fp);
      float spec = pow(max(dot(rd, uSunDir), 0.0), mix(1200.0, 30.0, rough)) * mix(80.0, 2.5, rough) * shade;
      vec3 sea = vec3(0.006, 0.026, 0.04) * (sun + uSkyAmb) * 2.0 + (a_sky(rd) + uSunCol * spec) * fres;
      col = mix(land, sea, ter.a);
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

/** `front` draws the near clouds and the lens over everything; the default draws the world behind. */
export function Sky({ progress, front = false }: { progress: MotionValue<number>; front?: boolean }) {
  const material = useMemo(() => {
    const m = new THREE.ShaderMaterial({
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
      depthTest: !front,
      depthWrite: false,
      transparent: front,
    });
    if (front) {
      // Premultiplied: src + dst * (1 - srcAlpha), so the vignette can darken and the grain can brighten.
      m.blending = THREE.CustomBlending;
      m.blendSrc = THREE.OneFactor;
      m.blendDst = THREE.OneMinusSrcAlphaFactor;
    }
    return m;
  }, [front]);

  useFrame((state) => {
    const p = progress.get();
    const camera = state.camera as THREE.PerspectiveCamera;
    camera.updateMatrixWorld();
    if (!front) updateAtmosphere(p, camera, state.size.height, state.clock.elapsedTime);
    const u = material.uniforms;
    u.uProjInv.value.copy(camera.projectionMatrixInverse);
    u.uCamWorld.value.copy(camera.matrixWorld);
    u.uRes.value.set(state.size.width, state.size.height);
    u.uSteps.value = state.size.width >= 1024 ? 10 : 6;
    // While the camera is in or near the deck, the stretch in front of the rocket is drawn over it.
    const alt = ATM.uAlt.value;
    const subject = cameraAt(p).dist;
    const near = alt > ATM.uCloudBase.value - subject - NEAR_DECK && alt < ATM.uCloudTop.value + subject + NEAR_DECK;
    u.uFrontClouds.value = near ? 1 : 0;
    u.uSplit.value = near ? subject : 0;
  });

  return (
    <mesh material={material} frustumCulled={false} renderOrder={front ? 50 : 10}>
      <planeGeometry args={[2, 2]} />
    </mesh>
  );
}
