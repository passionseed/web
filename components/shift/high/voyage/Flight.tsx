"use client";

import { type ReactNode, type RefObject, useEffect, useRef, useState } from "react";

import { Rocket } from "@/components/request-for-winners/theme-test/Rocket";
import { planetOf } from "@/lib/content/shift-high/voyage";
import { rocketColors } from "@/lib/shift-high/rocket";
import { BODIES, eyeOf, flightOf, type Frame, FRAMES_A_SECOND, HOLE_BODY, isHidden, placeName, type Room, type Trip } from "@/lib/shift-high/voyageFlight";
import type { Point, Way } from "@/lib/shift-high/voyageMap";
import { HOLE_SRC, nearSrc, planetSrc, type Stretch } from "@/lib/shift-high/voyageScene";

import f from "./flight.module.css";
import sky from "./sky.module.css";
import { isStill } from "./still";

/** How long to wait for pictures before flying without the late ones. */
const PATIENCE = 1500;
/** The fade into the map, as long as flight.module.css says. */
const LEAVE = 700;
/** Saturn's picture is mostly ring: its globe takes this much of it. */
const RINGED = 6;
const GLOBE = 134 / 320;
const HOLE_GLOBE = 0.51;
/** The words at the bottom of the screen take this much, in pixels. */
const FOOT = 90;

type Picture = Point & { n: number; radius: number; image: HTMLImageElement; share: number };
/** Where the middle of the picture is on screen, and how many pixels one map unit takes. */
type Frame2D = { x: number; y: number; unit: number };

/** What there is to read where the ship waits, and the button that ends the wait. `onGo`: leads somewhere else instead of flying on. */
export type Stop = { /** The planet, for a screen reader. */ name: string; body: ReactNode; button: string; onGo?: () => void };
const NO_STOPS: readonly Stop[] = [];

type FlightProps = {
  way: Way;
  trip: Trip;
  stretch: Stretch;
  /** The map to start from and come back to. Without it the flight fills the screen. */
  frame?: RefObject<HTMLElement | null>;
  /** One for each of the trip's halts. */
  stops?: readonly Stop[];
  onDone: () => void;
};

/**
 * The camera on its way: a full screen over the page, drawn on a canvas. Tapping "ข้าม" goes straight to the end. With
 * less motion nothing flies: only the still picture of each stop is shown.
 */
export function Flight({ way, trip, stretch, frame, stops = NO_STOPS, onDone }: FlightProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const ship = useRef<HTMLSpanElement>(null);
  const [leg, setLeg] = useState<number | null>(null);
  const [state, setState] = useState<"waiting" | "flying" | "leaving">("waiting");
  /** Which stop the ship waits at. Null: it flies. */
  const [stop, setStop] = useState<number | null>(null);
  const flyOn = useRef<() => void>(() => {});
  const go = useRef<HTMLButtonElement>(null);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });

  useEffect(() => {
    const draw = canvas.current?.getContext("2d");
    const { frames, holds } = flightOf(way, trip, roomOn(placeOf(frame?.current)));
    if (!draw || frames.length === 0) {
      done.current();
      return;
    }
    let stopped = false;
    let repaint: (() => void) | null = null;
    let request = 0;
    let timeout = 0;
    void picturesFor(way, stretch).then((pictures) => {
      if (stopped) return;
      setState("flying");
      const scene = sceneFor(way, pictures);
      let before = performance.now();
      let i = 0;
      let halt = 0;
      const last = frames.length - 1;
      const show = () => paint(draw, ship.current, placeOf(frame?.current), frames[i], scene, trip.kind !== "hop");
      repaint = show;
      const leave = () => {
        // The home sky comes in by itself. Only the map is faded into.
        if (trip.kind === "hop") return done.current();
        setState("leaving");
        timeout = window.setTimeout(() => done.current(), LEAVE);
      };
      const fly = (): void => {
        if (i === last) return leave();
        // Nothing moves with less motion: straight to the next stop.
        if (isStill()) return arrive(holds[halt] ?? last);
        before = performance.now();
        request = requestAnimationFrame(tick);
      };
      const arrive = (at: number): void => {
        i = at;
        show();
        setLeg(frames[i].leg);
        if (i !== holds[halt]) return fly();
        setStop(halt);
        flyOn.current = () => {
          // Once: a quick second tap must not start a second flight.
          flyOn.current = () => {};
          setStop(null);
          halt += 1;
          fly();
        };
      };
      let time = 0;
      const tick = (now: number) => {
        // A phone that stalls picks up where it was, and does not jump. The first frame may carry a time before the start.
        time += Math.min(0.05, Math.max(0, now - before) / 1000);
        before = now;
        const next = Math.round(time * FRAMES_A_SECOND);
        const until = holds[halt] ?? last;
        if (next < until) {
          i = next;
          show();
          setLeg(frames[i].leg);
          request = requestAnimationFrame(tick);
          return;
        }
        time = until / FRAMES_A_SECOND;
        arrive(until);
      };
      fly();
    });
    // While the ship waits nothing is drawn, but a turned phone has a new screen to fill.
    const resize = () => repaint?.();
    window.addEventListener("resize", resize);
    return () => {
      stopped = true;
      cancelAnimationFrame(request);
      window.clearTimeout(timeout);
      window.removeEventListener("resize", resize);
    };
  }, [way, trip, stretch, frame]);

  // The words are read out with the button, and a keyboard goes on with one key.
  useEffect(() => go.current?.focus({ preventScroll: true }), [stop]);

  const here = stop === null ? undefined : stops[stop];
  const [from, to] = [way.places[leg ?? -1], way.places[(leg ?? -1) + 1]].map((place) => (place ? placeName(place.at, (n) => planetOf(n).name) : null));
  return (
    <div className={f.flight} data-state={state} data-kind={trip.kind}>
      <div className={sky.air} />
      <canvas ref={canvas} className={f.canvas} aria-hidden="true" />
      <span ref={ship} className={f.ship} aria-hidden="true">
        <Rocket design={rocketColors(1234567)} idPrefix="voyage-flight-rocket" />
      </span>
      {here && (
        <section key={stop} className={f.stop} aria-label={here.name} style={{ maxHeight: `calc(100dvh - ${wordsFrom()}px)` }}>
          <div id="stop" className={f.words}>
            {here.body}
          </div>
          <div className={f.go}>
            <button ref={go} type="button" aria-describedby="stop" onClick={here.onGo ?? (() => flyOn.current())}>
              {here.button}
            </button>
            <Skip onSkip={() => done.current()} />
          </div>
        </section>
      )}
      {trip.kind !== "out" && !here && (
        <div className={f.foot}>
          <p role="status">
            {from && <small>{`จาก${from}`}</small>}
            {to}
          </p>
          <Skip onSkip={() => done.current()} />
        </div>
      )}
    </div>
  );
}

const Skip = ({ onSkip }: { onSkip: () => void }) => (
  <button type="button" className={f.skip} onClick={onSkip}>
    ข้าม
  </button>
);

/** Where the room for the words begins at a stop: planet and rocket share what is above. The longest words take 392 pixels. */
const wordsFrom = () => Math.round(Math.max(236, Math.min(window.innerHeight * 0.42, window.innerHeight - 394, 380)));
/** Room for the name over a planet is in the flight's own sums; this is only the edge of the screen. And half a rocket all around. */
const EDGE = { top: 34, side: 50, rocket: 34 };
function roomOn({ x, y, unit }: Frame2D): Room {
  const half = Math.min(window.innerWidth, 640) / 2;
  const sides = { left: (window.innerWidth / 2 - half + EDGE.side - x) / unit, right: (window.innerWidth / 2 + half - EDGE.side - x) / unit, top: (EDGE.top - y) / unit };
  return {
    flying: { ...sides, bottom: (window.innerHeight - FOOT - EDGE.rocket * 2 - y) / unit },
    waiting: { ...sides, bottom: (wordsFrom() - EDGE.rocket - 8 - y) / unit },
    globe: Math.min(84, 44 + Math.max(0, window.innerHeight - 640) * 0.16) / unit,
    tail: 80 / unit,
  };
}

async function picturesFor(way: Way, stretch: Stretch): Promise<Picture[]> {
  const onWay = way.places.map(({ at }) => at);
  const wanted = BODIES.map(({ n, x, y, radius }) => ({ n, x, y, radius, src: onWay.includes(n) ? nearSrc(n, stretch) : planetSrc(n, stretch), share: n === RINGED ? GLOBE : 312 / 320 }));
  if (onWay.includes("hole")) wanted.push({ n: 0, ...HOLE_BODY, src: HOLE_SRC, share: HOLE_GLOBE });
  const late = new Promise<null>((resolve) => window.setTimeout(() => resolve(null), PATIENCE));
  const loaded = wanted.map(async ({ src, ...rest }) => {
    const image = new Image();
    image.src = src;
    const ready = await Promise.race([image.decode().then(() => true, () => null), late]);
    return ready ? { ...rest, image } : null;
  });
  return (await Promise.all(loaded)).filter((one) => one !== null);
}

type Scene = {
  pictures: Picture[];
  /** The curve the rocket flies, in points the same distance apart. */
  line: readonly Point[];
  stars: (Point & { below: number })[];
  /** In the order of the way. */
  names: { n: number | null; name: string }[];
  font: string;
};
const STARS = 520;
const FIELD = 700;
const DEEP = 420;
function sceneFor(way: Way, pictures: Picture[]): Scene {
  let seed = 11;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  return {
    pictures,
    line: way.route.points,
    stars: Array.from({ length: STARS }, () => ({ x: random() * FIELD, y: random() * FIELD, below: 30 + random() * DEEP })),
    names: way.places.map(({ at }) => (typeof at === "number" ? { n: at, name: planetOf(at).name } : { n: at === "hole" ? 0 : null, name: "" })),
    font: getComputedStyle(document.querySelector("main") ?? document.body).fontFamily,
  };
}

const placeOf = (map: HTMLElement | null | undefined): Frame2D => {
  const box = map?.getBoundingClientRect();
  if (box) return { x: box.left + box.width / 2, y: box.top + box.height / 2, unit: box.width / 100 };
  return { x: window.innerWidth / 2, y: window.innerHeight / 2, unit: Math.min(window.innerWidth, 520) / 100 };
};
const clamp = (v: number) => Math.min(1, Math.max(0, v));
/** A globe as it stands on the screen, in pixels. */
type Globe = { x: number; y: number; radius: number };
/** A name as it stands there. */
type Label = { left: number; right: number; top: number; bottom: number };
const isIn = (label: Label | null, x: number, y: number, edge: number) => label !== null && x > label.left - edge && x < label.right + edge && y > label.top - edge && y < label.bottom + edge;
const distance = ({ left, right, top, bottom }: Label, x: number, y: number) => Math.hypot(Math.max(left - x, 0, x - right), Math.max(top - y, 0, y - bottom));
const isOn = (globes: readonly Globe[], x: number, y: number, edge: number) => globes.some((globe) => Math.hypot(globe.x - x, globe.y - y) < globe.radius + edge);

function paint(draw: CanvasRenderingContext2D, ship: HTMLElement | null, place: Frame2D, frame: Frame, scene: Scene, onMap: boolean): void {
  const { width, height } = fit(draw);
  const see = eyeOf(frame.view);
  /** From the map's units to pixels. */
  const spot = (point: Point) => {
    const seen = see(point);
    return { x: place.x + seen.x * place.unit, y: place.y + seen.y * place.unit, depth: seen.depth, scale: seen.scale * place.unit };
  };

  drawStars(draw, scene, frame, place, width, height);
  /** Where the words begin. */
  const foot = height - FOOT - 10;
  const goal = scene.pictures.find((one) => one.n === scene.names[frame.leg + 1]?.n);
  const rocket = rocketOf(frame, spot, place.unit);
  const length = ROCKET * place.unit * rocket.large * rocket.short;
  let label: Label | null = null;
  const worlds = scene.pictures.map((one) => ({ ...one, seen: spot(one) })).filter(({ seen, radius }) => seen.depth > radius * 0.5);
  for (const { n, image, share, radius, seen } of [...worlds].sort((a, b) => b.seen.depth - a.seen.depth)) {
    const globe = radius * seen.scale;
    const wide = (globe * 2) / share;
    const high = (wide * image.naturalHeight) / image.naturalWidth;
    // Passing right by us it gives way, so it never fills the screen. At a stop there is one planet to look at.
    // The one it just left stays as it is, until it would slide behind the words. A flight may begin right over it.
    const kept = n === goal?.n || n === scene.names[frame.leg]?.n;
    draw.globalAlpha = clamp((seen.depth / radius - 0.5) / 0.8) * (kept ? 1 : 1 - frame.stop * 0.8) * (n === goal?.n ? 1 : Math.max(kept ? 1 - frame.close : 0, clamp((foot - seen.y - globe) / 70)));
    draw.drawImage(image, seen.x - wide / 2, seen.y - high / 2, wide, high);
    // The next planet says its name. The one the ship leaves stops saying it.
    const { name } = scene.names[n === goal?.n ? frame.leg + 1 : Math.max(0, frame.leg)];
    if (!kept || !name) continue;
    draw.font = `600 17px ${scene.font}`;
    const top = seen.y - globe - 14;
    const half = draw.measureText(name).width / 2;
    const room = Math.min(seen.x, width - seen.x) - half;
    const box = { left: seen.x - half, right: seen.x + half, top: top - 18, bottom: top + 5 };
    // It gives way to the rocket.
    const off = Math.min(...[-0.45, 0, 0.5].map((share) => distance(box, rocket.x + Math.cos(rocket.turn) * length * share, rocket.y + Math.sin(rocket.turn) * length * share)));
    draw.globalAlpha = (n === goal?.n ? frame.close * (1 - frame.left) : frame.left ** 3) * clamp((globe - 7) / 8) * clamp((room - 4) / 16) * clamp((top - 20) / 12) * clamp((off - 4) / 14);
    if (n === goal?.n) label = box;
    draw.textAlign = "center";
    draw.fillStyle = "#fff";
    draw.fillText(name, seen.x, top);
  }
  draw.globalAlpha = 1;

  const globes = worlds.map(({ radius, seen }) => ({ x: seen.x, y: seen.y, radius: radius * seen.scale }));
  drawAhead(draw, scene.line, frame, length / 2 + 8, spot, globes, label, foot);
  drawTail(draw, scene.line, frame, length * 0.36, spot, globes, label, foot);

  if (!ship) return;
  // From over a world the camera first has to come round to the rocket. On the map it is there all the time.
  ship.style.opacity = isHidden(see, frame.ship) ? "0" : `${onMap ? 1 : shown(frame)}`;
  ship.style.width = `${ROCKET * place.unit}px`;
  ship.style.transform = `translate(${rocket.x}px, ${rocket.y}px) translate(-50%, -50%) rotate(${rocket.turn}rad) scale(${rocket.large * rocket.short}, ${rocket.large})`;
}

type Spot = (point: Point) => { x: number; y: number; depth: number; scale: number };
/** How long the rocket is on the map, in map units, and how much larger it gets where the camera is close. */
const ROCKET = 10.5;
const CLOSE_UP = 0.8;
type RocketLook = { x: number; y: number; /** Radians, nose first. */ turn: number; large: number; /** Seen partly from behind it looks shorter. */ short: number };
/** 0 to 1: how much of the rocket and its line there is while the camera comes to them. */
const shown = ({ close }: Frame) => clamp((close - 0.93) / 0.06);
function rocketOf({ ship, nose }: Frame, spot: Spot, unit: number): RocketLook {
  const [at, ahead] = [spot(ship), spot({ x: ship.x + Math.cos(nose) * 0.1, y: ship.y + Math.sin(nose) * 0.1 })];
  const flat = Math.hypot(ahead.x - at.x, ahead.y - at.y) / (at.scale * 0.1);
  return { x: at.x, y: at.y, turn: Math.atan2(ahead.y - at.y, ahead.x - at.x), large: 1 + clamp((at.scale / unit - 0.8) / 1.2) * CLOSE_UP, short: Math.min(1, flat) };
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

/** Dust far under the page, the same wherever we are: it only drifts past, the deeper the slower. */
function drawStars(draw: CanvasRenderingContext2D, { stars }: Scene, { view }: Frame, place: Frame2D, width: number, height: number): void {
  const see = eyeOf(view);
  const wrap = (v: number, middle: number) => middle + ((((v - middle + FIELD / 2) % FIELD) + FIELD) % FIELD) - FIELD / 2;
  draw.fillStyle = "#fff";
  for (const star of stars) {
    const at = { x: wrap(star.x, view.x), y: wrap(star.y, view.y) };
    const seen = see(at, star.below);
    const [left, top] = [place.x + seen.x * place.unit, place.y + seen.y * place.unit];
    if (seen.depth < 2 || left < 0 || left > width || top < 0 || top > height) continue;
    draw.globalAlpha = clamp((FIELD / 2 - Math.hypot(at.x - view.x, at.y - view.y)) / 60) * (0.85 - (star.below / DEEP) * 0.5);
    round(draw, left, top, Math.min(1.5, 0.5 + 40 / seen.depth));
  }
  draw.globalAlpha = 1;
}

/** Between two dots, in pixels: the same everywhere on the screen. */
const DOTS = 13;
/** Still ahead: small dots to beside the next planet, smaller and fainter the further off. `from`: how far off the ship's middle they begin, in pixels. */
function drawAhead(draw: CanvasRenderingContext2D, line: readonly Point[], frame: Frame, from: number, spot: Spot, globes: readonly Globe[], label: Label | null, foot: number): void {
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
    draw.globalAlpha = (0.35 + 0.6 * near) * clamp((off - from) / 8) * (1 - stop) * share * clamp((foot - dot.y) / 30);
    round(draw, dot.x, dot.y, 1.1 + 1.4 * near);
  }
  draw.globalAlpha = 1;
}

/** How long the tail is, in pixels. */
const TAIL = 120;
/** Behind: a short tail that tapers off. It ends above the words at the foot of the screen, and never lies on a planet. */
function drawTail(draw: CanvasRenderingContext2D, line: readonly Point[], frame: Frame, from: number, spot: Spot, globes: readonly Globe[], label: Label | null, foot: number): void {
  const along = Math.floor(frame.along);
  // From the ship backwards, each with how far off it is.
  const seen = [{ ...spot(line[along]), run: 0 }];
  for (let i = along - 1; i >= 0 && seen[seen.length - 1].run < from + TAIL; i--) {
    const [here, last] = [spot(line[i]), seen[seen.length - 1]];
    seen.push({ ...here, run: last.run + Math.hypot(here.x - last.x, here.y - last.y) });
  }
  // Just after setting off it is shorter, and still ends in a point.
  const long = Math.min(TAIL, seen[seen.length - 1].run - from);
  draw.strokeStyle = "#fff";
  seen.slice(1).forEach((here, i) => {
    const left = 1 - (here.run - from) / long;
    if (here.run <= from || left <= 0 || here.depth <= 2) return;
    if (isOn(globes, here.x, here.y, 3) || isIn(label, here.x, here.y, 4)) return;
    draw.globalAlpha = 0.6 * shown(frame) * left * clamp((foot - here.y) / 30);
    draw.lineWidth = 0.5 + 3 * left;
    draw.beginPath();
    draw.moveTo(seen[i].x, seen[i].y);
    draw.lineTo(here.x, here.y);
    draw.stroke();
  });
  draw.globalAlpha = 1;
}
