"use client";

import { type ReactNode, type RefObject, useEffect, useRef, useState } from "react";

import { Rocket } from "@/components/request-for-winners/theme-test/Rocket";
import { planetOf } from "@/lib/content/shift-high/voyage";
import { rocketColors } from "@/lib/shift-high/rocket";
import type { Vec } from "@/lib/shift-high/space";
import { BODIES, eyeOf, flightOf, type Frame, FRAMES_A_SECOND, HOLE_BODY, isHidden, placeName, type Seen, type Trip } from "@/lib/shift-high/voyageFlight";
import type { Way } from "@/lib/shift-high/voyageMap";
import { STEP } from "@/lib/shift-high/voyagePath";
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

type Picture = { n: number; at: Vec; radius: number; image: HTMLImageElement; share: number };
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
    const { frames, path, holds } = flightOf(way, trip, poseOn(placeOf(frame?.current)));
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
      const scene = sceneFor(way, pictures, path.points);
      let before = performance.now();
      let i = 0;
      let halt = 0;
      const last = frames.length - 1;
      const show = () => paint(draw, ship.current, placeOf(frame?.current), frames[i], scene);
      repaint = show;
      const leave = () => {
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
      {trip.kind !== "out" && !here && state !== "leaving" && (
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

/** Where a planet stands while the ship waits at it: high on the screen, with the room under the rocket for the words. In pixels first. */
function stopOn(height: number): { globe: number; middle: number } {
  const spare = Math.max(0, height - 640);
  const globe = 44 + Math.min(40, spare * 0.16);
  return { globe, middle: 52 + globe + Math.min(60, spare * 0.13) };
}
/** Where the room for the words begins: under the rocket's flame. */
function wordsFrom(): number {
  const { globe, middle } = stopOn(window.innerHeight);
  return Math.round(middle + globe * 2.35 + 34);
}
function poseOn({ y, unit }: Frame2D): { radius: number; y: number } {
  const { globe, middle } = stopOn(window.innerHeight);
  return { radius: globe / unit, y: (middle - y) / unit };
}

async function picturesFor(way: Way, stretch: Stretch): Promise<Picture[]> {
  const onWay = way.places.map(({ at }) => at);
  const wanted = BODIES.map(({ n, at, radius }) => ({ n, at, radius, src: onWay.includes(n) ? nearSrc(n, stretch) : planetSrc(n, stretch), share: n === RINGED ? GLOBE : 312 / 320 }));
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
  line: readonly Vec[];
  stars: Vec[];
  /** In the order of the way. */
  names: { n: number | null; name: string }[];
  font: string;
};
const STARS = 520;
const FIELD = 420;
function sceneFor(way: Way, pictures: Picture[], line: readonly Vec[]): Scene {
  let seed = 11;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  return {
    pictures,
    line,
    stars: Array.from({ length: STARS }, () => ({ x: random() * FIELD, y: random() * FIELD, z: random() * FIELD })),
    names: way.places.map(({ at }) => (typeof at === "number" ? { n: at, name: planetOf(at).name } : { n: null, name: "" })),
    font: getComputedStyle(document.querySelector("main") ?? document.body).fontFamily,
  };
}

const placeOf = (map: HTMLElement | null | undefined): Frame2D => {
  const box = map?.getBoundingClientRect();
  if (box) return { x: box.left + box.width / 2, y: box.top + box.height / 2, unit: box.width / 100 };
  return { x: window.innerWidth / 2, y: window.innerHeight / 2, unit: Math.min(window.innerWidth, 520) / 100 };
};
const clamp = (v: number) => Math.min(1, Math.max(0, v));

function paint(draw: CanvasRenderingContext2D, ship: HTMLElement | null, place: Frame2D, frame: Frame, scene: Scene): void {
  const { width, height } = fit(draw);
  const see = eyeOf(frame.camera);
  const x = (v: number) => place.x + v * place.unit;
  const y = (v: number) => place.y + v * place.unit;

  drawStars(draw, scene, frame, place, width, height);
  const rocket = rocketOf(frame, see);
  drawWay(draw, scene.line, frame, rocket, see, x, y);
  const goal = scene.pictures.find((one) => one.n === scene.names[frame.leg + 1]?.n);
  const front = goal ? see(goal.at).depth : 0;

  for (const { n, image, share, radius, seen } of scene.pictures.map((one) => ({ ...one, seen: see(one.at) })).sort((a, b) => b.seen.depth - a.seen.depth)) {
    if (seen.depth < radius * 0.5) continue;
    const globe = radius * seen.scale * place.unit;
    const wide = (globe * 2) / share;
    const high = (wide * image.naturalHeight) / image.naturalWidth;
    // Passing right by us it gives way, so it never fills the screen.
    draw.globalAlpha = clamp((seen.depth / radius - 0.5) / 0.8);
    // At a stop there is one planet to look at. The others step back, and none stands in front of it.
    if (n !== goal?.n) draw.globalAlpha *= 1 - frame.stop * (seen.depth < front ? 1 : 0.8);
    draw.drawImage(image, x(seen.x) - wide / 2, y(seen.y) - high / 2, wide, high);
    // Only of the planets just left and next: others would slide past the edge half read.
    const name = scene.names.slice(Math.max(0, frame.leg), frame.leg + 3).find((one) => one.n === n)?.name;
    if (name && globe > 26) {
      // Above it, because the rocket comes from below. It fades before an edge would cut it or the rocket flies over it.
      draw.font = `600 17px ${scene.font}`;
      const [middle, high] = [x(seen.x), y(seen.y) - globe - 14];
      const room = Math.min(middle, width - middle) - draw.measureText(name).width / 2;
      const clear = clamp((globe - 26) / 24) * frame.close * clamp((room - 4) / 24) * clamp((high - 24) / 24) * clamp((height - FOOT - high) / 24) * clamp((Math.hypot(x(rocket.at.x) - middle, y(rocket.at.y) - high) - 44) / 24);
      draw.globalAlpha *= n === goal?.n ? Math.max(clear, frame.stop) : clear * (1 - frame.stop);
      draw.textAlign = "center";
      draw.fillStyle = "#fff";
      draw.fillText(name, middle, high);
    }
  }
  draw.globalAlpha = 1;

  if (!ship) return;
  ship.style.opacity = frame.stop < 0.5 && isHidden(see, frame.ship) ? "0" : "";
  ship.style.width = `${ROCKET * place.unit}px`;
  ship.style.transform = `translate(${x(rocket.at.x)}px, ${y(rocket.at.y)}px) translate(-50%, -50%) rotate(${rocket.turn}rad) scale(${rocket.large * rocket.short}, ${rocket.large})`;
}

/** How long the rocket is on the map, in map units, and how much larger it is up close. */
const ROCKET = 10.5;
const CLOSE_UP = 1.4;
/** And smaller again at a stop, next to its planet. */
const AT_STOP = 0.9;
type RocketLook = { at: Seen; /** Radians, nose first. */ turn: number; large: number; /** Seen partly from behind it looks shorter. */ short: number; /** Half its length, in points of the line. */ half: number };
function rocketOf({ ship, nose, close, stop }: Frame, see: ReturnType<typeof eyeOf>): RocketLook {
  const [at, ahead] = [see(ship), see({ x: ship.x + nose.x, y: ship.y + nose.y, z: ship.z + nose.z })];
  const flat = Math.min(1, Math.hypot(ahead.x - at.x, ahead.y - at.y) / at.scale);
  const large = 1 + close * (CLOSE_UP - stop * AT_STOP);
  const short = 1 - close * (1 - Math.max(0.5, flat));
  return { at, turn: Math.atan2(ahead.y - at.y, ahead.x - at.x), large, short, half: (ROCKET * large * short) / 2 / (at.scale * Math.max(0.3, flat)) / STEP };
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

/** Dust all around, the same wherever we are: it only streams past. */
function drawStars(draw: CanvasRenderingContext2D, { stars }: Scene, { camera }: Frame, place: Frame2D, width: number, height: number): void {
  const see = eyeOf(camera);
  const wrap = (v: number, middle: number) => middle + ((((v - middle + FIELD / 2) % FIELD) + FIELD) % FIELD) - FIELD / 2;
  draw.fillStyle = "#fff";
  for (const star of stars) {
    const seen = see({ x: wrap(star.x, camera.at.x), y: wrap(star.y, camera.at.y), z: wrap(star.z, camera.at.z) });
    if (seen.depth < 2) continue;
    const [left, top] = [place.x + seen.x * place.unit, place.y + seen.y * place.unit];
    if (left < 0 || left > width || top < 0 || top > height) continue;
    draw.globalAlpha = clamp((FIELD / 2 - seen.depth) / 80) * 0.9;
    const wide = Math.min(4, 1 + 45 / seen.depth);
    draw.beginPath();
    draw.arc(left, top, wide / 2, 0, Math.PI * 2);
    draw.fill();
  }
  draw.globalAlpha = 1;
}

/** How many points of the line a dash and the gap after it take. */
const DASH = 7;
const GAP = 7;
/** The line behind the rocket fades out over this many points: what is left of an older turn says nothing. */
const TRAIL = 90;
/** Flown: one line, from the tail. Still ahead, as far as the next stop: dashes from the nose, which grow as they come near. */
function drawWay(draw: CanvasRenderingContext2D, line: readonly Vec[], { along, until, stop }: Frame, { half }: RocketLook, see: ReturnType<typeof eyeOf>, x: (v: number) => number, y: (v: number) => number): void {
  draw.strokeStyle = "#fff";
  /** One piece, as thick as its near end asks for. */
  const stroke = (from: number, to: number, strong: number) => {
    const piece = line.slice(from, to + 1).map(see);
    const near = Math.min(...piece.map(({ depth }) => depth));
    if (piece.length < 2 || near < 3) return;
    draw.globalAlpha = strong * clamp((near - 3) / 12);
    draw.lineWidth = Math.min(3, Math.max(1.2, 60 / near));
    draw.beginPath();
    for (const at of piece) draw.lineTo(x(at.x), y(at.y));
    draw.stroke();
  };
  const last = Math.min(line.length - 1, Math.round(until));
  const tail = Math.min(line.length - 1, Math.floor(along - half));
  for (let to = tail; to > 0 && to > tail - TRAIL; to -= DASH) stroke(Math.max(0, to - DASH), to, 0.4 * (1 - (tail - to) / TRAIL));
  // Dashes stay where they are in space: the rocket flies over them.
  const nose = Math.ceil(along + half);
  for (let from = 0; from < last; from += DASH + GAP) if (from + DASH > nose) stroke(Math.max(from, nose), Math.min(last, from + DASH), 0.75 * (1 - stop));
  draw.globalAlpha = 1;
}
