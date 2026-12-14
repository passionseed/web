import * as THREE from "three";

/**
 * Procedural surface detail for the Sculta models, which carry no UVs: each
 * pattern is computed from the mesh's own coordinates (metres, Y up, the
 * stack's axis at x = z = 0), so it sticks to the part however it moves.
 * Injected into the standard PBR material, so lighting stays physical.
 *
 *   hull     panel rings and seams, corrugated skirts and intertanks,
 *            streaky grime, and exhaust soot that builds at the base after ignition
 *   ink      the black roll-pattern paint: slight wear
 *   bell     engine nozzles: the brazed tube wall, heat-darkened lips
 *   rust     the red launch tower: weathered paint
 *   deck     the launcher platform: plate grid and stains
 *   grime    everything else: light dirt
 */

export type SurfaceKind = "hull" | "ink" | "bell" | "rust" | "truss" | "deck" | "grime";

/** Which pattern each Sculta material name gets. */
export function surfaceFor(materialName: string): SurfaceKind {
  if (materialName === "white") return "hull";
  if (materialName === "black") return "ink";
  if (materialName === "engine") return "bell";
  if (materialName === "lut") return "rust";
  if (materialName === "arm") return "truss";
  if (materialName === "mlp") return "deck";
  return "grime";
}

const NOISE = /* glsl */ `
  varying vec3 vObj;
  uniform float uSoot;
  uniform float uFrost;
  float sd_hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float sd_noise(vec2 p) {
    vec2 i = floor(p); vec2 f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(sd_hash(i), sd_hash(i + vec2(1.0, 0.0)), u.x), mix(sd_hash(i + vec2(0.0, 1.0)), sd_hash(i + vec2(1.0, 1.0)), u.x), u.y);
  }
  float sd_fbm(vec2 p) { return 0.55 * sd_noise(p) + 0.3 * sd_noise(p * 2.3 + 7.1) + 0.15 * sd_noise(p * 5.1 + 3.7); }
  // Distance (metres) to the nearest line of a set spaced \`step\` apart.
  float sd_line(float x, float step) { return (0.5 - abs(fract(x / step) - 0.5)) * step; }
  // Swing arms are trusses (pad.sculta: 14.6 x 2.2 x 1.6 m boxes, centred x -12.6, every 14.8 m from y 20):
  // keep the chords, posts and diagonals, cut the rest. Negative = metal.
  float sd_truss(vec3 o) {
    vec3 n = normalize(cross(dFdx(o), dFdy(o)));
    float panel = 14.6 / 6.0;
    float u = o.x + 12.6 + 7.3;
    float v = mod(o.y - 20.0 + 7.4, 14.8) - 7.4;
    float s = fract(u / panel);
    float post = min(s, 1.0 - s) * panel;
    float flip = mod(floor(u / panel), 2.0);
    float along = flip > 0.5 ? s : 1.0 - s;
    if (abs(n.z) > 0.5) return min(min(1.1 - abs(v), post), abs(v - mix(-1.1, 1.1, along)) * 0.74) - 0.17;
    if (abs(n.y) > 0.5) return min(min(0.8 - abs(o.z), post), abs(o.z - mix(-0.8, 0.8, along)) * 0.9) - 0.14;
    return -1.0;
  }
  // Cryogenic frost on the tank walls once the stack is fuelled: S-IC LOX tank, S-II, S-IVB.
  float sd_frost(float y, float arc) {
    float band = step(24.0, y) * step(y, 38.6) + step(49.0, y) * step(y, 69.5) + step(77.5, y) * step(y, 90.5);
    // A hard, slightly wavy frost line at each tank's lower edge, patchy above it.
    float n = sd_fbm(vec2(arc * 0.55, y * 0.8));
    float streak = sd_fbm(vec2(arc * 2.4, y * 0.12));
    return uFrost * band * smoothstep(0.3, 0.55, n * 0.7 + streak * 0.5);
  }
`;

const PATTERNS: Record<SurfaceKind, string> = {
  hull: /* glsl */ `
    float r = max(length(vObj.xz), 0.001);
    float ang = atan(vObj.z, vObj.x);
    float arc = ang * r;
    float y = vObj.y;
    float ring = 1.0 - smoothstep(0.0, 0.05, sd_line(y, 2.4));
    float seam = 1.0 - smoothstep(0.0, 0.04, sd_line(arc, 6.28318 * r / 16.0));
    // Corrugated skirts and intertanks: stage 1's aft skirt and intertank, the forward skirt, the interstage.
    float corr = step(5.6, y) * step(y, 8.6) + step(22.5, y) * step(y, 27.0) + step(38.0, y) * step(y, 47.6) + step(72.5, y) * step(y, 78.1);
    float ribs = 1.0 - 0.07 * corr * (0.5 + 0.5 * sin(arc * 14.0));
    // Streaky grime, running down the stack.
    float streak = sd_fbm(vec2(arc * 0.9, y * 0.06));
    float grime = 0.9 + 0.1 * smoothstep(0.25, 0.75, sd_fbm(vObj.xy * 0.18 + vObj.zy * 0.11)) - 0.05 * smoothstep(0.55, 0.85, streak);
    float panel = 1.0 - 0.08 * ring - 0.06 * seam;
    // Exhaust soot climbing the base after ignition.
    float soot = uSoot * (1.0 - smoothstep(3.0, 15.0, y)) * (0.55 + 0.45 * sd_noise(vec2(arc * 0.7, y * 0.5)));
    diffuseColor.rgb *= panel * ribs * grime;
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16, 0.14, 0.12), clamp(soot, 0.0, 0.85));
    float frost = sd_frost(y, arc);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.8, 0.84, 0.9), frost * 0.55);
  `,
  ink: /* glsl */ `
    float frost = sd_frost(vObj.y, atan(vObj.z, vObj.x) * max(length(vObj.xz), 0.001));
    float wear = sd_fbm(vObj.xy * 0.4 + vObj.zy * 0.3);
    diffuseColor.rgb *= 0.85 + 0.3 * wear;
    float soot = uSoot * (1.0 - smoothstep(3.0, 15.0, vObj.y));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.05, 0.045, 0.04), clamp(soot, 0.0, 0.6));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.6, 0.64, 0.7), frost * 0.7);
  `,
  bell: /* glsl */ `
    float ang = atan(vObj.z, vObj.x);
    // The brazed tube wall: fine ribs running down the nozzle.
    float tubes = 0.5 + 0.5 * sin(ang * 140.0);
    float heat = sd_fbm(vObj.xy * 1.3 + vObj.zy * 0.9);
    diffuseColor.rgb *= 0.78 + 0.22 * tubes;
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.22, 0.2, 0.26), smoothstep(0.55, 0.85, heat) * 0.5);
  `,
  rust: /* glsl */ `
    float n = sd_fbm(vObj.xy * 0.35 + vObj.zy * 0.27);
    float flake = smoothstep(0.62, 0.8, sd_fbm(vObj.xy * 2.1 + vObj.zy * 1.7));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.36, 0.13, 0.08), smoothstep(0.45, 0.85, n) * 0.6);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.55, 0.5, 0.46), flake * 0.25);
  `,
  truss: /* glsl */ `
    if (sd_truss(vObj) > 0.0) discard;
    float n = sd_fbm(vObj.xy * 0.35 + vObj.zy * 0.27);
    diffuseColor.rgb = vec3(0.3, 0.028, 0.02);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.3, 0.11, 0.07), smoothstep(0.45, 0.85, n) * 0.6);
  `,
  deck: /* glsl */ `
    float grid = 1.0 - smoothstep(0.0, 0.07, min(sd_line(vObj.x, 4.0), sd_line(vObj.z, 4.0)));
    float stain = sd_fbm(vObj.xz * 0.08);
    float burn = uSoot * (1.0 - smoothstep(6.0, 26.0, length(vObj.xz)));
    diffuseColor.rgb *= (1.0 - 0.12 * grid) * (0.82 + 0.25 * stain);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.1, 0.09, 0.08), clamp(burn, 0.0, 0.8));
  `,
  grime: /* glsl */ `
    diffuseColor.rgb *= 0.88 + 0.16 * sd_fbm(vObj.xy * 0.3 + vObj.zy * 0.2);
  `,
};

const ROUGH: Record<SurfaceKind, string> = {
  hull: "roughnessFactor = clamp(roughnessFactor + 0.12 * (sd_fbm(vObj.xy * 0.5) - 0.5) + 0.4 * frost, 0.2, 1.0);",
  ink: "roughnessFactor = clamp(roughnessFactor - 0.08 + 0.5 * frost, 0.2, 1.0);",
  bell: "roughnessFactor = clamp(roughnessFactor + 0.15 * (sd_fbm(vObj.xy * 2.0) - 0.5), 0.15, 1.0);",
  rust: "roughnessFactor = clamp(roughnessFactor + 0.15, 0.3, 1.0);",
  truss: "roughnessFactor = 0.7;",
  deck: "roughnessFactor = clamp(roughnessFactor + 0.1, 0.3, 1.0);",
  grime: "",
};

/** Shared by every textured material: exhaust soot after ignition, frost while the stack is fuelled. */
export type SurfaceUniforms = { uSoot: { value: number }; uFrost: { value: number } };

/** Add the pattern for `kind` to a standard material. */
export function addSurfaceDetail(material: THREE.MeshStandardMaterial, kind: SurfaceKind, uniforms: SurfaceUniforms) {
  material.customProgramCacheKey = () => `rfw-surface-${kind}`;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uSoot = uniforms.uSoot;
    shader.uniforms.uFrost = uniforms.uFrost;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vObj;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvObj = position;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${NOISE}`)
      .replace("#include <color_fragment>", `#include <color_fragment>\n${PATTERNS[kind]}`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>\n${ROUGH[kind]}`);
  };
  if (kind === "truss") material.side = THREE.DoubleSide;
  material.needsUpdate = true;
}

/** Shadow-pass material for the trusses, cut the same way, so their shadows are lattices too. */
export function trussDepthMaterial(): THREE.MeshDepthMaterial {
  const material = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
  material.customProgramCacheKey = () => "rfw-truss-depth";
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vObj;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvObj = position;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${NOISE}`)
      .replace("#include <clipping_planes_fragment>", "#include <clipping_planes_fragment>\nif (sd_truss(vObj) > 0.0) discard;");
  };
  return material;
}
