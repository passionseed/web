import * as THREE from "three";

/**
 * Holographic logo stickers the team presses onto the rocket: the PassionSeed
 * logo and The Next Decade's. Each is contour die-cut like a real vinyl
 * sticker: the logo printed over holographic foil, inside a silver margin
 * that follows its outline. The foil's rainbow shifts with the angle to the
 * camera, so it shimmers as the rocket rolls and pitches.
 *
 * Two textures per sticker, drawn on canvases with the same layout so their
 * UVs line up:
 *   art    the logo as printed
 *   shape  masks: red = the logo's silhouette (foil), green = the margin
 */

const MARGIN_STEPS = 24;

export type LogoSticker = { art: THREE.CanvasTexture; shape: THREE.CanvasTexture; aspect: number };

/** Draw `img` into a canvas of `w` x `h`, padded by `pad` px, optionally turned 90 degrees anticlockwise. */
function place(ctx: CanvasRenderingContext2D, img: HTMLImageElement, w: number, h: number, pad: number, turn: boolean) {
  ctx.save();
  if (turn) {
    ctx.translate(0, h);
    ctx.rotate(-Math.PI / 2);
    ctx.drawImage(img, pad, pad, h - pad * 2, w - pad * 2);
  } else {
    ctx.drawImage(img, pad, pad, w - pad * 2, h - pad * 2);
  }
  ctx.restore();
}

/** The logo's silhouette in one flat colour. */
function silhouette(img: HTMLImageElement, w: number, h: number, pad: number, turn: boolean, color: string) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d")!;
  place(ctx, img, w, h, pad, turn);
  ctx.globalCompositeOperation = "source-in";
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, w, h);
  return c;
}

/**
 * A die-cut holo sticker from a logo image (transparent background).
 * `turn` rotates it 90 degrees anticlockwise, so a logo on a rocket that will
 * lie nose-right in orbit stands upright there.
 */
export function logoSticker(url: string, imageAspect: number, turn = false, long = 1024): LogoSticker {
  const aspect = turn ? 1 / imageAspect : imageAspect;
  const w = aspect >= 1 ? long : Math.round(long * aspect);
  const h = aspect >= 1 ? Math.round(long / aspect) : long;
  const pad = Math.round(Math.min(w, h) * 0.09);
  const margin = pad * 0.8;

  const artCanvas = document.createElement("canvas");
  artCanvas.width = w;
  artCanvas.height = h;
  const shapeCanvas = document.createElement("canvas");
  shapeCanvas.width = w;
  shapeCanvas.height = h;
  const art = new THREE.CanvasTexture(artCanvas);
  const shape = new THREE.CanvasTexture(shapeCanvas);
  // Raw values: the shader treats both as data and writes sRGB-ish colour straight out.
  art.colorSpace = THREE.NoColorSpace;
  shape.colorSpace = THREE.NoColorSpace;
  art.anisotropy = shape.anisotropy = 8;

  const img = new Image();
  img.decoding = "async";
  img.onload = () => {
    place(artCanvas.getContext("2d")!, img, w, h, pad, turn);
    // The margin: the silhouette stamped in a ring around itself (a cheap dilation).
    const ctx = shapeCanvas.getContext("2d")!;
    const green = silhouette(img, w, h, pad, turn, "#00ff00");
    for (let i = 0; i < MARGIN_STEPS; i++) {
      const a = (i / MARGIN_STEPS) * Math.PI * 2;
      ctx.drawImage(green, Math.cos(a) * margin, Math.sin(a) * margin);
      ctx.drawImage(green, Math.cos(a) * margin * 0.5, Math.sin(a) * margin * 0.5);
    }
    ctx.drawImage(silhouette(img, w, h, pad, turn, "#ff0000"), 0, 0);
    art.needsUpdate = true;
    shape.needsUpdate = true;
  };
  img.src = url;
  return { art, shape, aspect };
}

const HOLO_VERT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vN;
  varying vec3 vW;
  void main() {
    vUv = uv;
    vec4 w = modelMatrix * vec4(position, 1.0);
    vW = w.xyz;
    vN = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;

const HOLO_FRAG = /* glsl */ `
  uniform sampler2D uShape;
  uniform sampler2D uArt;
  uniform float uTime;
  uniform float uOpacity;
  uniform float uReveal;
  varying vec2 vUv;
  varying vec3 vN;
  varying vec3 vW;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  void main() {
    vec4 t = texture2D(uShape, vUv);
    vec4 art = texture2D(uArt, vUv);
    // Pressed on from the centre out.
    float reveal = 1.0 - smoothstep(uReveal * 0.74 - 0.03, uReveal * 0.74, length(vUv - 0.5));
    float a = t.a * reveal * uOpacity;
    if (a < 0.02) discard;
    vec3 n = normalize(vN);
    vec3 v = normalize(cameraPosition - vW);
    float f = clamp(abs(dot(n, v)), 0.0, 1.0);
    // Foil: a rainbow that slides with the viewing angle, with fine diffraction lines.
    float h = fract(f * 2.4 + vUv.x * 0.55 - vUv.y * 0.35 + uTime * 0.035);
    vec3 rainbow = 0.55 + 0.45 * cos(6.28318 * (h + vec3(0.0, 0.33, 0.67)));
    vec3 foil = mix(vec3(0.84, 0.87, 0.93), rainbow, 0.78);
    foil *= 0.9 + 0.1 * sin((vUv.x + vUv.y) * 260.0);
    float glint = pow(1.0 - f, 3.0) * 0.5 + pow(f, 24.0) * 0.7;
    float sparkle = step(0.993, hash(floor(vUv * 96.0) + floor(uTime * 7.0)));
    vec3 edge = vec3(0.9, 0.91, 0.94) * (0.7 + 0.4 * f);
    // The logo printed on the foil: its colours, lifted by the foil underneath so the rainbow still shows through.
    vec3 printed = art.rgb * (0.72 + 0.42 * foil);
    vec3 face = mix(foil, printed, art.a * 0.86) + (glint + sparkle) * (1.0 - art.a * 0.6);
    float wf = clamp(t.r, 0.0, 1.0);
    vec3 col = mix(edge, face, wf);
    gl_FragColor = vec4(col, a);
  }
`;

export function holoMaterial(sticker: LogoSticker): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: HOLO_VERT,
    fragmentShader: HOLO_FRAG,
    uniforms: {
      uShape: { value: sticker.shape },
      uArt: { value: sticker.art },
      uTime: { value: 0 },
      uOpacity: { value: 1 },
      uReveal: { value: 0 },
    },
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
}

/** A patch of cylinder wall the sticker sits on: centred at angle `phi` (0 faces the camera), `width` metres of arc, `height` metres along the stack. */
export function stickerGeometry(radius: number, phi: number, width: number, height: number): THREE.CylinderGeometry {
  const arc = width / radius;
  return new THREE.CylinderGeometry(radius, radius, height, 24, 1, true, phi - arc / 2, arc);
}
