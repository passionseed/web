/** What a flight looks like, one moment at a time: pure drawing on a canvas, from the frames of lib/shift-high/voyageFlight.ts. Flight.tsx says when. */
import { planetOf } from "@/lib/content/shift-high/voyage";
import { BODIES, eyeOf, type Frame, globesOf, HOLE_BODY, LENS, type StopRoom, STREAM } from "@/lib/shift-high/voyageFlight";
import { type Globes, globesFor } from "@/lib/shift-high/voyageGlobe";
import type { Point, Way } from "@/lib/shift-high/voyageMap";
import { HOLE_SRC, nearSrc, planetSrc, ringSrc, spinSrc, type Stretch } from "@/lib/shift-high/voyageScene";

/** How long to wait for pictures before flying without the late ones. */
const PATIENCE = 1500;
/** Saturn's picture is mostly ring: its globe takes this much of it. */
const RINGED = 6;
const GLOBE = 134 / 320;
const HOLE_GLOBE = 0.51;
/** The words at the bottom of the screen take this much, in pixels. */
export const FOOT = 90;

type Picture = Point & { n: number; radius: number; image: HTMLImageElement; share: number; /** Its ground, to turn it under its light. Only the planets on the way do. */ ground?: HTMLImageElement | null; /** Lies over the turning globe. */ ring?: HTMLImageElement | null };
/** Where the middle of the picture is on screen, and how many pixels one map unit takes. */
export type Frame2D = { x: number; y: number; unit: number };

export async function picturesFor(way: Way, stretch: Stretch): Promise<Picture[]> {
  const onWay = way.places.map(({ at }) => at);
  const wanted = BODIES.map(({ n, x, y, radius }) => ({ n, x, y, radius, src: onWay.includes(n) ? nearSrc(n, stretch) : planetSrc(n, stretch), share: n === RINGED ? GLOBE : 312 / 320 }));
  if (onWay.includes("hole")) wanted.push({ n: 0, ...HOLE_BODY, src: HOLE_SRC, share: HOLE_GLOBE });
  const late = new Promise<null>((resolve) => window.setTimeout(() => resolve(null), PATIENCE));
  const load = async (src: string): Promise<HTMLImageElement | null> => {
    const image = new Image();
    image.src = src;
    return (await Promise.race([image.decode().then(() => true, () => null), late])) ? image : null;
  };
  const loaded = wanted.map(async ({ src, ...rest }) => {
    const turns = rest.n > 0 && onWay.includes(rest.n);
    const [image, ground, ring] = await Promise.all([load(src), turns ? load(spinSrc(rest.n)) : null, turns && rest.n === RINGED ? load(ringSrc(stretch)) : null]);
    return image && { ...rest, image, ring, ground };
  });
  return (await Promise.all(loaded)).filter((one) => one !== null);
}

type Scene = {
  pictures: Picture[];
  /** Null: planets are still pictures. */
  globes: Globes | null;
  /** The curve the rocket flies, in points the same distance apart. */
  line: readonly Point[];
  stars: Star[];
  /** In the order of the way. */
  names: { n: number | null; name: string }[];
  font: string;
};
/** Stars at three depths, all around the camera: near ones that stream past, more in the middle, and most of them so far off that they hardly move. Each layer is a cube of sky, `field` units wide, that repeats. */
type Layer = { count: number; field: number; size: number; share: number };
const LAYERS: readonly Layer[] = [
  { count: 1300, field: 2600, size: 0.7, share: 0.5 },
  { count: 800, field: 760, size: 0.95, share: 0.62 },
  { count: 330, field: 270, size: 1.25, share: 0.6 },
];
type Star = Point & { layer: Layer; below: number };
export function sceneFor(way: Way, pictures: Picture[], stretch: Stretch): Scene {
  let seed = 11;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  return {
    pictures,
    globes: globesFor(new Map(pictures.flatMap(({ n, ground }) => (ground ? [[n, ground] as const] : []))), stretch.id),
    line: way.route.points,
    stars: LAYERS.flatMap((layer) => Array.from({ length: layer.count }, () => ({ layer, x: random() * layer.field, y: random() * layer.field, below: random() * layer.field }))),
    names: way.places.map(({ at }) => (typeof at === "number" ? { n: at, name: planetOf(at).name } : { n: at === "hole" ? 0 : null, name: "" })),
    font: getComputedStyle(document.querySelector("main") ?? document.body).fontFamily,
  };
}

export const placeOf = (map: HTMLElement | null | undefined): Frame2D => {
  const box = map?.getBoundingClientRect();
  if (box) return { x: box.left + box.width / 2, y: box.top + box.height / 2, unit: box.width / 100 };
  return { x: window.innerWidth / 2, y: window.innerHeight / 2, unit: Math.min(window.innerWidth, 520) / 100 };
};
const clamp = (v: number) => Math.min(1, Math.max(0, v));
/** A globe as it stands on the screen, in pixels. */
type Globe = { x: number; y: number; radius: number };
/** Where a name stands. */
type Label = { left: number; right: number; top: number; bottom: number };
/** The name over a planet. `room`: how clearly there is room for it, 0 to 1. */
type Name = { name: string; box: Label; room: number };
const isIn = (label: Label | null, x: number, y: number, edge: number) => label !== null && x > label.left - edge && x < label.right + edge && y > label.top - edge && y < label.bottom + edge;
const distance = ({ left, right, top, bottom }: Label, x: number, y: number) => Math.hypot(Math.max(left - x, 0, x - right), Math.max(top - y, 0, y - bottom));
/** How far a planet's middle is from a name, in pixels. A ring reaches twice as far to the sides. */
const besideName = (label: Label, { x, y }: Point, ringed: boolean) => Math.hypot(Math.max(label.left - x, 0, x - label.right) / (ringed ? 1.9 : 1), Math.max(label.top - y, 0, y - label.bottom));
const isOn = (globes: readonly Globe[], x: number, y: number, edge: number) => globes.some((globe) => Math.hypot(globe.x - x, globe.y - y) < globe.radius + edge);

export function paint(draw: CanvasRenderingContext2D, ship: HTMLElement | null, place: Frame2D, frame: Frame, scene: Scene, onMap: boolean, clock: number, stopRoom: StopRoom, closer: { goal: number; past: number }): void {
  const { width, height } = fit(draw);
  const see = eyeOf(frame.view);
  /** From the map's units to pixels. */
  const spot = (point: Point) => {
    const seen = see(point);
    return { x: place.x + seen.x * place.unit, y: place.y + seen.y * place.unit, depth: seen.depth, scale: seen.scale * place.unit };
  };

  /** Where the words begin. */
  const foot = height - FOOT - 10;
  const goal = scene.pictures.find((one) => one.n === scene.names[frame.leg + 1]?.n);
  const rocket = rocketOf(frame, spot, place.unit);
  const length = ROCKET * place.unit * rocket.large * rocket.short;
  // A far planet is drawn small and grows as the ship comes near, and one it is at fills the screen.
  const placed = globesOf(frame, stopRoom, closer);
  const worlds = scene.pictures
    .map((one) => {
      const globe = placed[one.n - 1];
      const { depth, ...seen } = spot(one);
      if (!globe) return { ...one, ...seen, depth, close: 0, globe: one.radius * seen.scale };
      return { ...one, x: place.x + globe.x * place.unit, y: place.y + globe.y * place.unit, depth, close: globe.close, globe: globe.radius * place.unit };
    })
    .filter(({ depth, radius }) => depth > radius * 0.5);
  draw.font = `600 17px ${scene.font}`;
  draw.textAlign = "left";
  const nameOver = ({ x, y }: Point, globe: number, name: string): Name => {
    const half = draw.measureText(name).width / 2;
    const top = y - globe - 14;
    const box = { left: x - half, right: x + half, top: top - 18, bottom: top + 5 };
    // It gives way to the rocket.
    const off = Math.min(...[-0.45, 0, 0.5].map((share) => distance(box, rocket.x + Math.cos(rocket.turn) * length * share, rocket.y + Math.sin(rocket.turn) * length * share)));
    return { name, box, room: clamp((globe - 3) / 2) * clamp((Math.min(x, width - x) - half - 4) / 16) * clamp((top - 20) / 12) * clamp((off - 4) / 14) };
  };
  const next = worlds.find(({ n }) => n === goal?.n);
  const nextName = next ? nameOver(next, next.globe, scene.names[frame.leg + 1].name) : null;
  const label = nextName?.box ?? null;
  const labelShown = nextName ? frame.close * (1 - frame.stop) * nextName.room : 0;
  drawStars(draw, scene, frame, place, width, height, clock, [label]);
  const write = ({ name, box }: Name, share: number) => {
    draw.globalAlpha = share;
    draw.fillStyle = "#fff";
    draw.fillText(name, box.left, box.bottom - 5);
  };
  // The far ones first, and the one the ship is at or leaves last.
  const globes: Globe[] = [];
  const near = (n: number) => (n === frame.past.n || n === frame.goal.n ? 1 : 0);
  for (const { n, image, ring, share, radius, x, y, depth, close, globe } of [...worlds].sort((a, b) => near(a.n) - near(b.n) || b.globe * near(a.n) - a.globe * near(b.n) || b.depth - a.depth)) {
    const wide = (globe * 2) / share;
    const high = (wide * image.naturalHeight) / image.naturalWidth;
    const isNext = n === next?.n;
    let there = clamp((depth / radius - 0.5) / 0.8);
    if (!isNext) {
      // Passing right by us it gives way, so it never fills the screen. At a stop there is one planet to look at.
      // The one it just left falls behind as it is, and is gone by the next stop: the words at the foot have their own dark.
      there *= n === frame.past.n ? 1 - frame.goal.share : (1 - frame.stop) * clamp((foot - y - globe) / 70);
    }
    // Nothing shows behind the name to read.
    if (label && !isNext && n !== frame.past.n) there *= 1 - labelShown * (1 - clamp((besideName(label, { x, y }, n === RINGED) - globe) / 10));
    if (there > 0.3) globes.push({ x, y, radius: globe });
    draw.globalAlpha = there;
    const turns = scene.globes?.has(n) ?? false;
    if (!turns || ring) draw.drawImage(image, x - wide / 2, y - high / 2, wide, high);
    if (turns) scene.globes?.draw(draw, n, { x, y, radius: globe }, clock * SPIN, close);
    if (turns && ring) draw.drawImage(ring, x - wide / 2, y - high / 2, wide, high);
    // From far off it is a point of light.
    const light = isNext ? clamp((FAR_LIGHT - globe) / 12) : 0;
    if (light > 0) {
      draw.globalCompositeOperation = "lighter";
      draw.globalAlpha = there * light;
      for (let k = 0; k < 2; k++) draw.drawImage(image, x - wide / 2, y - high / 2, wide, high);
      draw.globalCompositeOperation = "source-over";
    }
  }
  if (nextName) write(nextName, labelShown);
  draw.globalAlpha = 1;

  drawAhead(draw, scene.line, frame, length / 2 + 8, spot, globes, label, foot, next ? clamp((FAR_LIGHT - next.globe) / 12) : 0);
  const sway = floating(clock, frame);
  const afloat = { ...rocket, x: rocket.x + sway.x, y: rocket.y + sway.y, turn: rocket.turn + sway.turn };
  drawExhaust(draw, scene.line, frame, afloat, length, spot, globes, label, foot, clock);

  if (!ship) return;
  // From over a world the camera first has to come round to the rocket. On the map it is there all the time.
  ship.style.opacity = `${onMap ? 1 : shown(frame)}`;
  ship.style.width = `${ROCKET * place.unit}px`;
  ship.style.transform = `translate(${afloat.x}px, ${afloat.y}px) translate(-50%, -50%) rotate(${afloat.turn}rad) scale(${rocket.large * rocket.short}, ${rocket.large})`;
}

type Spot = (point: Point) => { x: number; y: number; depth: number; scale: number };
/** It floats and sways: some 8 pixels up and down at a stop, hardly at all at full speed. */
function floating(clock: number, { speed }: Frame): { x: number; y: number; turn: number } {
  const much = (1 - speed * 0.85) * Math.min(1, clock / 1.5);
  return { x: Math.sin(clock * 1.15) * 2.4 * much, y: Math.sin(clock * 1.9) * 4 * much, turn: Math.sin(clock * 1.35 + 1) * 0.045 * much };
}
/** How long the rocket is on the map, in map units, and how much larger it gets where the camera is close. */
const ROCKET = 8.5;
const CLOSE_UP = 0.6;
/** The shortest it is at a stop, in pixels. */
const SHORTEST = 52;
type RocketLook = { x: number; y: number; /** Radians, nose first. */ turn: number; large: number; /** Seen partly from behind it looks shorter. */ short: number };
/** 0 to 1: how much of the rocket and its line there is while the camera comes to them. */
const shown = ({ close }: Frame) => clamp((close - 0.93) / 0.06);
function rocketOf({ ship, nose, stop }: Frame, spot: Spot, unit: number): RocketLook {
  const [at, ahead] = [spot(ship), spot({ x: ship.x + Math.cos(nose) * 0.1, y: ship.y + Math.sin(nose) * 0.1 })];
  const flat = Math.hypot(ahead.x - at.x, ahead.y - at.y) / (at.scale * 0.1);
  const short = Math.min(1, flat);
  const turn = Math.atan2(ahead.y - at.y, ahead.x - at.x);
  const near = 1 + clamp((at.scale / unit - 0.8) / 1.2) * CLOSE_UP;
  const more = Math.max(0, SHORTEST / (ROCKET * unit * short) - near) * stop;
  // It grows backwards: its nose stays where it is, off the planet it waits at.
  const back = (more * ROCKET * unit * short) / 2;
  return { x: at.x - Math.cos(turn) * back, y: at.y - Math.sin(turn) * back, turn, large: near + more, short };
}

function fit(draw: CanvasRenderingContext2D): { width: number; height: number } {
  const [width, height, dense] = [window.innerWidth, window.innerHeight, Math.min(2, window.devicePixelRatio || 1)];
  const { canvas } = draw;
  if (canvas.width !== Math.round(width * dense) || canvas.height !== Math.round(height * dense)) {
    canvas.width = Math.round(width * dense);
    canvas.height = Math.round(height * dense);
  }
  draw.setTransform(dense, 0, 0, dense, 0, 0);
  draw.clearRect(0, 0, width, height);
  return { width, height };
}

const round = (draw: CanvasRenderingContext2D, x: number, y: number, radius: number) => {
  draw.beginPath();
  draw.arc(x, y, radius, 0, Math.PI * 2);
  draw.fill();
};

/** Which way everything drifts when the ship does not fly, in map units a second. */
const DRIFT = { x: 1.6, y: -5 };
/** The light of a moment, in seconds: a star that streams by is a short line this long, and never longer than `STREAK` pixels. */
const MOMENT = 0.05;
const STREAK = 84;
/** Dust all around, over the page as well as under it. It streams by as the ship flies, the further off the slower, and never stands still. Faint behind words. */
function drawStars(draw: CanvasRenderingContext2D, { stars }: Scene, { view, travel, speed, nose }: Frame, place: Frame2D, width: number, height: number, clock: number, names: readonly (Label | null)[]): void {
  const [sin, cos, high, flat] = [Math.sin(view.turn), Math.cos(view.turn), Math.sin(view.lean), Math.cos(view.lean)];
  // Where the camera is: off the page, behind what it looks at. The ship's own way counts for more than it is, so one feels the speed.
  const eye = { x: view.x - sin * flat * view.far + travel.x + DRIFT.x * clock, y: view.y + cos * flat * view.far + travel.y + DRIFT.y * clock, below: -high * view.far };
  const back = { x: Math.cos(nose) * speed * STREAM * MOMENT, y: Math.sin(nose) * speed * STREAM * MOMENT };
  const zoom = LENS * place.unit;
  draw.fillStyle = draw.strokeStyle = "#fff";
  draw.lineCap = "round";
  for (const { x, y, below, layer } of stars) {
    const { field, size, share } = layer;
    const [dx, dy, dz] = [around(x - eye.x, field), around(y - eye.y, field), around(below - eye.below, field)];
    const on = dx * sin - dy * cos;
    const depth = on * flat + dz * high;
    // Neither right in front of us nor where the cube of sky ends.
    const there = clamp(depth / (field * 0.17) - 0.5) * clamp((field / 2 - Math.hypot(dx, dy, dz)) / (field * 0.1));
    if (there === 0) continue;
    const scale = zoom / depth;
    const [left, top] = [place.x + (dx * cos + dy * sin) * scale, place.y - (on * high - dz * flat) * scale];
    if (left < -STREAK || left > width + STREAK || top < -STREAK || top > height + STREAK) continue;
    const words = top > height - FOOT || names.some((name) => isIn(name, left, top, 5));
    draw.globalAlpha = there * share * (words ? 0.3 : 1);
    // Where it was a moment ago.
    const was = on + back.x * sin - back.y * cos;
    const before = zoom / Math.max(1, was * flat + dz * high);
    let [mx, my] = [place.x + ((dx + back.x) * cos + (dy + back.y) * sin) * before - left, place.y - (was * high - dz * flat) * before - top];
    const long = Math.hypot(mx, my);
    if (long < 1.5) {
      draw.fillRect(left - size, top - size, size * 2, size * 2);
      continue;
    }
    if (long > STREAK) [mx, my] = [(mx * STREAK) / long, (my * STREAK) / long];
    draw.lineWidth = size * 1.5;
    draw.beginPath();
    draw.moveTo(left, top);
    draw.lineTo(left + mx, top + my);
    draw.stroke();
  }
  draw.globalAlpha = 1;
}
/** A distance in a sky that repeats: at most half its width, either way. */
const around = (v: number, field: number) => v - Math.round(v / field) * field;

/** The next planet is a far light while its globe is smaller than this, in pixels, and the way there is lost in the dark after `LOST` pixels. */
const FAR_LIGHT = 24;
const LOST = 230;
/** How fast a planet turns, in radians a second: some 6 pixels at the middle of one as wide as the screen. */
const SPIN = 0.03;
/** Between two dots, in pixels: the same everywhere on the screen. */
const DOTS = 13;
/** Still ahead: small dots to beside the next planet, smaller and fainter the further off. `from`: how far off the ship's middle they begin, in pixels. `far`: 1 while the planet is only a light, and the way to it cannot be seen to its end. */
function drawAhead(draw: CanvasRenderingContext2D, line: readonly Point[], frame: Frame, from: number, spot: Spot, globes: readonly Globe[], label: Label | null, foot: number, far: number): void {
  const { along, until, stop } = frame;
  const share = shown(frame);
  const last = Math.min(line.length - 1, Math.round(until));
  const seen = [];
  for (let i = last; i > along; i -= 1) seen.push(spot(line[i]));
  if (seen.length < 2) return;
  seen.push(spot(line[Math.max(0, Math.floor(along))]));
  // Counted from the far end, so they lie still and the ship flies into them.
  const dots: { x: number; y: number; far: number }[] = [];
  let [run, next] = [0, 0];
  for (let i = 1; i < seen.length; i++) {
    const [a, b] = [seen[i - 1], seen[i]];
    const step = Math.hypot(b.x - a.x, b.y - a.y);
    for (; step > 0 && next <= run + step; next += DOTS) dots.push({ x: a.x + ((b.x - a.x) * (next - run)) / step, y: a.y + ((b.y - a.y) * (next - run)) / step, far: next });
    run += step;
  }
  draw.fillStyle = "#fff";
  for (const dot of dots) {
    const off = run - dot.far;
    if (off < from || isOn(globes, dot.x, dot.y, 3) || isIn(label, dot.x, dot.y, 4)) continue;
    const near = 1 - clamp((off - from) / 420);
    draw.globalAlpha = (0.35 + 0.6 * near) * clamp((off - from) / 8) * (1 - stop) * share * clamp((foot - dot.y) / 30) * (1 - far * clamp((off - from - LOST * 0.4) / (LOST * 0.6)));
    round(draw, dot.x, dot.y, 1.1 + 1.4 * near);
  }
  draw.globalAlpha = 1;
}

/** The engines, behind the middle of the rocket, against its length. And half as wide as both together. */
const ENGINES = 0.21;
const ENGINES_WIDE = 0.042;
/** How long the tail is behind the flame, in pixels. */
const TAIL = 110;
/** Fire and behind it a tail that tapers off, as one line along the way the ship came: it bends with a turn. The fire is short at a stop and long at full speed. The tail ends above the words and never lies on a planet. */
function drawExhaust(draw: CanvasRenderingContext2D, line: readonly Point[], frame: Frame, ship: RocketLook, length: number, spot: Spot, globes: readonly Globe[], label: Label | null, foot: number, clock: number): void {
  const flicker = clock === 0 ? 1 : 1 + 0.11 * Math.sin(clock * 47) + 0.09 * Math.sin(clock * 29);
  const fire = (length * 0.24 + 40 * frame.speed) * flicker;
  // Just inside the engines, under the rocket, so there is never a gap.
  const engines = { x: ship.x - Math.cos(ship.turn) * length * ENGINES, y: ship.y - Math.sin(ship.turn) * length * ENGINES };
  // From the engines backwards, each point with how far off it is.
  const seen = [{ ...engines, run: 0 }];
  const add = (x: number, y: number) => {
    const last = seen[seen.length - 1];
    seen.push({ x, y, run: last.run + Math.hypot(x - last.x, y - last.y) });
  };
  for (let i = Math.floor(frame.along); i >= 0 && seen[seen.length - 1].run < fire + TAIL; i--) {
    const here = spot(line[i]);
    // Only what lies behind the engines, and a little further, so the line leaves them smoothly.
    const off = (engines.x - here.x) * Math.cos(ship.turn) + (engines.y - here.y) * Math.sin(ship.turn);
    if (here.depth > 2 && (seen.length > 1 || off > 7)) add(here.x, here.y);
  }
  const flown = seen[seen.length - 1].run;
  // Just after setting off there is no way behind it yet: the fire points straight back.
  if (flown < fire) {
    const [last, from] = [seen[seen.length - 1], seen[seen.length - 2]];
    const back = from ? Math.atan2(last.y - from.y, last.x - from.x) : ship.turn + Math.PI;
    add(last.x + Math.cos(back) * (fire - flown), last.y + Math.sin(back) * (fire - flown));
  }

  const share = shown(frame);
  const tail = Math.min(TAIL, Math.max(0, flown - fire));
  draw.strokeStyle = "#fff";
  draw.lineCap = "butt";
  for (let i = 1; i < seen.length; i++) {
    const { x, y, run } = seen[i];
    const left = 1 - (run - fire) / Math.max(1, tail);
    if (run < fire * 0.55 || left <= 0) continue;
    if (isOn(globes, x, y, 3) || isIn(label, x, y, 4)) continue;
    draw.globalAlpha = 0.5 * share * Math.min(1, left) * clamp((foot - y) / 30) * clamp((run - fire * 0.5) / (fire * 0.4));
    draw.lineWidth = 0.5 + 2.6 * Math.min(1, left);
    draw.beginPath();
    draw.moveTo(seen[i - 1].x, seen[i - 1].y);
    draw.lineTo(x, y);
    draw.stroke();
  }

  // The fire: widest at the engines, along the same points.
  const wide = (length / ship.short) * ENGINES_WIDE;
  const edge: { x: number; y: number }[] = [];
  const other: { x: number; y: number }[] = [];
  let tip = seen[1];
  for (let i = 0; i < seen.length && (i < 2 || seen[i - 1].run < fire); i++) {
    const [a, b] = [seen[Math.max(0, i - 1)], seen[Math.min(seen.length - 1, i + 1)]];
    const long = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const half = wide * Math.max(0, 1 - seen[i].run / fire) ** 0.75;
    const [nx, ny] = [(-(b.y - a.y) / long) * half, ((b.x - a.x) / long) * half];
    edge.push({ x: seen[i].x + nx, y: seen[i].y + ny });
    other.unshift({ x: seen[i].x - nx, y: seen[i].y - ny });
    tip = seen[i];
  }
  const colour = draw.createLinearGradient(engines.x, engines.y, tip.x, tip.y);
  colour.addColorStop(0, "rgba(255, 255, 255, 0.95)");
  colour.addColorStop(0.45, "rgba(255, 214, 190, 0.75)");
  colour.addColorStop(1, "rgba(255, 190, 160, 0.1)");
  draw.fillStyle = colour;
  draw.globalAlpha = share;
  draw.beginPath();
  [...edge, ...other].forEach(({ x, y }, i) => (i === 0 ? draw.moveTo(x, y) : draw.lineTo(x, y)));
  draw.fill();
  draw.globalAlpha = 1;
}
