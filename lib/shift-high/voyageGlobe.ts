/**
 * Planets that turn: the ground slides round under a light that stays where it is, so nothing at a stop is a still
 * picture, and it stays sharp when a planet is wider than the screen (Big, 28 Dec: "when at the planet go closer"). The
 * ground comes unrolled and grey from scripts/shift-high/render-voyage.py (`spin`); the light, the thin air and the
 * colours are the same sums as there. The graphics chip does them, on one canvas of its own. Without one (null) the
 * flight shows the still pictures instead.
 */
import type { Stretch } from "./voyageScene";

const SUN = [-0.62, -0.62, 0.48];
/** From close by one sees more of the day side: the camera is then a little more between the planet and its sun. */
const CLOSE_SUN = [-0.6, -0.36, 0.72];
const sunAt = (close: number): number[] => {
  const sun = SUN.map((v, i) => v + (CLOSE_SUN[i] - v) * close);
  return sun.map((v) => v / Math.hypot(...sun));
};
/** How each body leans, where its picture on the map begins to turn, and its air. SMALL_TURN in render-voyage.py. */
const POSES: Readonly<Record<number, { tilt: number; from: number; air: number }>> = {
  1: { tilt: 0.35, from: 2.6, air: 0.06 },
  2: { tilt: 0.2, from: 0.5, air: 0 },
  3: { tilt: 0.3, from: 2, air: 0.06 },
  4: { tilt: 0.3, from: 0.9, air: 0 },
  5: { tilt: 0.16, from: 0.1, air: 0.06 },
  6: { tilt: 0.3, from: 0.4, air: 0.05 },
  7: { tilt: 0.3, from: 0.4, air: 0.06 },
};
/** Near black to light, at the brightnesses 0, 0.18, 0.45, 0.75 and 1. RAMPS in render-voyage.py. */
const RAMPS: Readonly<Record<Stretch["id"], readonly string[]>> = {
  cold: ["#07090c", "#171d23", "#4a5963", "#93a2a8", "#d5dbd9"],
  sand: ["#0b0a08", "#25211b", "#6f6657", "#b3a891", "#e4dcc8"],
  amber: ["#0c0805", "#2b1d11", "#7d5730", "#c4965c", "#ecd6ad"],
  rust: ["#0b0504", "#2c110b", "#7e3620", "#c06a42", "#e9bd95"],
  dusk: ["#0a080c", "#211a26", "#5d4c63", "#a591a6", "#e0d3dc"],
};

const CORNERS = `#version 300 es
void main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4.0 - 1.0, 0.0, 1.0); }`;
/** One pixel of a globe. The picture of the ground has its brightness above and its slope towards the sun below. */
const LIGHT = `#version 300 es
precision highp float;
uniform sampler2D ground;
uniform vec2 middle;
uniform float radius, turned, tilt, air, rock;
uniform vec3 sun, ramp[5];
out vec4 colour;
const float ROUND = 6.2831853;
vec3 tint(float v) {
  if (v < 0.18) return mix(ramp[0], ramp[1], v / 0.18);
  if (v < 0.45) return mix(ramp[1], ramp[2], (v - 0.18) / 0.27);
  if (v < 0.75) return mix(ramp[2], ramp[3], (v - 0.45) / 0.3);
  return mix(ramp[3], ramp[4], (v - 0.75) / 0.25);
}
void main() {
  vec2 at = vec2(gl_FragCoord.x - middle.x, middle.y - gl_FragCoord.y) / radius;
  if (rock > 0.5) {
    float a = atan(at.y, at.x);
    at /= 1.0 - 0.1 * (1.0 + sin(a * 2.0 + 0.7)) - 0.05 * sin(a * 3.0 + 2.0) - 0.025 * sin(a * 7.0);
  }
  float far = length(at);
  float cover = clamp((1.0 - far) * radius + 0.5, 0.0, 1.0);
  if (cover == 0.0) { colour = vec4(0.0); return; }
  float z = sqrt(max(0.0, 1.0 - far * far));
  float up = at.y * cos(tilt) - z * sin(tilt);
  float on = at.y * sin(tilt) + z * cos(tilt);
  float across = (atan(at.x, on) + turned) / ROUND;
  float down = clamp(asin(clamp(up, -1.0, 1.0)) / ROUND + 0.25, 0.003, 0.497);
  // Less of the picture is needed for a small globe, and near the edge, where a pixel covers a lot of ground.
  float size = float(textureSize(ground, 0).x);
  float less = log2(size / (ROUND * radius)) - log2(max(z, 0.12)) * 0.5;
  float bright = textureLod(ground, vec2(across, down), less).r;
  float steep = textureLod(ground, vec2(across, down + 0.5), less).r - 0.5;
  float flat_ = dot(vec3(at, z), sun);
  float lit = max(0.0, flat_ - steep * clamp(z * 2.2, 0.0, 1.0) * 2.0);
  float v = bright * lit * clamp(flat_ * 3.2 + 0.25, 0.0, 1.0) + 0.006 + air * exp(-z * z * 26.0) * clamp(flat_ + 0.35, 0.0, 1.0);
  // A little grain, or the dark side shows steps.
  float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
  colour = vec4(clamp(tint(clamp(v, 0.0, 1.0)) + grain / 200.0, 0.0, 1.0) * cover, cover);
}`;

/** A globe in the picture, in pixels. */
type Spot = { x: number; y: number; radius: number };
export type Globes = {
  /** Which of them can be drawn. */
  has: (n: number) => boolean;
  /** Draws one onto a canvas, turned this far, in radians. `close`: 1 at a stop, 0 from far off. */
  draw: (onto: CanvasRenderingContext2D, n: number, spot: Spot, turned: number, close: number) => void;
  free: () => void;
};

function programOf(gl: WebGL2RenderingContext): WebGLProgram | null {
  const program = gl.createProgram();
  for (const [kind, text] of [[gl.VERTEX_SHADER, CORNERS], [gl.FRAGMENT_SHADER, LIGHT]] as const) {
    const shader = gl.createShader(kind);
    if (!shader) return null;
    gl.shaderSource(shader, text);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  return gl.getProgramParameter(program, gl.LINK_STATUS) ? program : null;
}

/** The planets of one flight. `grounds`: their unrolled pictures. Null when the browser cannot do it. */
export function globesFor(grounds: ReadonlyMap<number, HTMLImageElement>, family: Stretch["id"]): Globes | null {
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl2", { antialias: false, depth: false, premultipliedAlpha: true });
  const program = gl && programOf(gl);
  if (!gl || !program) return null;
  gl.useProgram(program);
  gl.bindVertexArray(gl.createVertexArray());
  gl.enable(gl.SCISSOR_TEST);
  const place = (name: string) => gl.getUniformLocation(program, name);
  const at = { middle: place("middle"), radius: place("radius"), turned: place("turned"), tilt: place("tilt"), air: place("air"), rock: place("rock"), sun: place("sun") };
  gl.uniform3fv(place("ramp"), RAMPS[family].flatMap((hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)));
  const textures = new Map([...grounds].map(([n, image]) => {
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, image);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    // Drawn once out of sight: everything reaches the graphics chip now, and not in the middle of the flight.
    gl.viewport(0, 0, 1, 1);
    gl.scissor(0, 0, 1, 1);
    gl.uniform1f(at.radius, 1);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return [n, texture] as const;
  }));
  gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  let lost = false;
  canvas.addEventListener("webglcontextlost", () => (lost = true));
  return {
    has: (n) => !lost && textures.has(n),
    draw: (onto, n, { x, y, radius }, turned, close) => {
      const [dense, { width, height }] = [onto.getTransform().a, onto.canvas];
      if (canvas.width !== width || canvas.height !== height) [canvas.width, canvas.height] = [width, height];
      // Only the part of it that is on the screen.
      const [left, top] = [Math.max(0, Math.floor((x - radius) * dense) - 1), Math.max(0, Math.floor((y - radius) * dense) - 1)];
      const [wide, high] = [Math.min(width, Math.ceil((x + radius) * dense) + 1) - left, Math.min(height, Math.ceil((y + radius) * dense) + 1) - top];
      if (wide <= 0 || high <= 0) return;
      const { tilt, from, air } = POSES[n];
      gl.viewport(0, 0, wide, high);
      gl.scissor(0, 0, wide, high);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.bindTexture(gl.TEXTURE_2D, textures.get(n)!);
      gl.uniform2f(at.middle, x * dense - left, high - (y * dense - top));
      gl.uniform1f(at.radius, radius * dense);
      gl.uniform1f(at.turned, from + turned);
      gl.uniform1f(at.tilt, tilt);
      gl.uniform1f(at.air, air);
      gl.uniform1f(at.rock, n === 4 ? 1 : 0);
      gl.uniform3fv(at.sun, sunAt(close));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      onto.drawImage(canvas, 0, height - high, wide, high, left / dense, top / dense, wide / dense, high / dense);
    },
    free: () => gl.getExtension("WEBGL_lose_context")?.loseContext?.(),
  };
}
