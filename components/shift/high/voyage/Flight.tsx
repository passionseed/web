"use client";

import { type RefObject, useEffect, useRef, useState } from "react";

import { Rocket } from "@/components/request-for-winners/theme-test/Rocket";
import { planetOf } from "@/lib/content/shift-high/voyage";
import { rocketColors } from "@/lib/shift-high/rocket";
import { BODIES, eyeOf, type Frame, FRAMES_A_SECOND, framesOf, HOLE_BODY, isHidden, placeName, trackOf, type Trip, type Vec } from "@/lib/shift-high/voyageFlight";
import type { Way } from "@/lib/shift-high/voyageMap";
import { HOLE_SRC, nearSrc, planetSrc, type Stretch } from "@/lib/shift-high/voyageScene";

import f from "./flight.module.css";
import sky from "./sky.module.css";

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

/**
 * The camera on its way: a full screen over the page, drawn on a canvas. `frame`: the map to start from and come back to;
 * without it the flight fills the screen. Tapping "ข้าม" goes straight to the end.
 */
export function Flight({ way, trip, stretch, frame, onDone }: { way: Way; trip: Trip; stretch: Stretch; frame?: RefObject<HTMLElement | null>; onDone: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const ship = useRef<HTMLSpanElement>(null);
  const [leg, setLeg] = useState<number | null>(null);
  const [state, setState] = useState<"waiting" | "flying" | "leaving">("waiting");
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });

  useEffect(() => {
    const draw = canvas.current?.getContext("2d");
    const frames = framesOf(way, trip);
    if (!draw || frames.length === 0) {
      done.current();
      return;
    }
    let stopped = false;
    let request = 0;
    void picturesFor(way, stretch).then((pictures) => {
      if (stopped) return;
      setState("flying");
      const scene = sceneFor(way, pictures, trip.kind === "out" ? way.here : null);
      let before = performance.now();
      let time = 0;
      const tick = (now: number) => {
        // A phone that stalls picks up where it was, and does not jump. The first frame may carry a time before the start.
        time += Math.min(0.05, Math.max(0, now - before) / 1000);
        before = now;
        const i = Math.min(frames.length - 1, Math.round(time * FRAMES_A_SECOND));
        paint(draw, ship.current, placeOf(frame?.current), frames[i], scene);
        setLeg(frames[i].leg);
        if (i < frames.length - 1) {
          request = requestAnimationFrame(tick);
          return;
        }
        setState("leaving");
        if (trip.kind === "hop") done.current();
        else window.setTimeout(() => !stopped && done.current(), LEAVE);
      };
      request = requestAnimationFrame(tick);
    });
    return () => {
      stopped = true;
      cancelAnimationFrame(request);
    };
  }, [way, trip, stretch, frame]);

  const [from, to] = [way.places[leg ?? -1], way.places[(leg ?? -1) + 1]].map((place) => (place ? placeName(place.at, (n) => planetOf(n).name) : null));
  return (
    <div className={f.flight} data-state={state} data-over={trip.kind === "tour" ? undefined : "true"}>
      <div className={sky.air} />
      <canvas ref={canvas} className={f.canvas} aria-hidden="true" />
      <span ref={ship} className={f.ship} aria-hidden="true">
        <Rocket design={rocketColors(1234567)} idPrefix="voyage-flight-rocket" />
      </span>
      {trip.kind !== "out" && (
        <div className={f.foot}>
          <p role="status">
            {from && <small>{`จาก${from}`}</small>}
            {to}
          </p>
          <button type="button" onClick={() => done.current()}>
            ข้าม
          </button>
        </div>
      )}
    </div>
  );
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
  /** One for each leg. */
  tracks: Vec[][];
  /** Legs before this one are flown. Null: whichever the ship is on. */
  here: number | null;
  stars: Vec[];
  /** In the order of the way. */
  names: { n: number | null; name: string }[];
  font: string;
};
const STARS = 520;
const FIELD = 420;
function sceneFor(way: Way, pictures: Picture[], here: number | null): Scene {
  let seed = 11;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  return {
    pictures,
    tracks: way.legs.map((leg, i) => trackOf(leg, way.places[i], way.places[i + 1])),
    here,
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
  drawWay(draw, scene, frame, see, x, y);

  for (const { n, image, share, radius, seen } of scene.pictures.map((one) => ({ ...one, seen: see(one.at) })).sort((a, b) => b.seen.depth - a.seen.depth)) {
    if (seen.depth < radius * 0.5) continue;
    const globe = radius * seen.scale * place.unit;
    const wide = (globe * 2) / share;
    const high = (wide * image.naturalHeight) / image.naturalWidth;
    // Passing right by us it gives way, so it never fills the screen.
    draw.globalAlpha = clamp((seen.depth / radius - 0.5) / 0.8);
    draw.drawImage(image, x(seen.x) - wide / 2, y(seen.y) - high / 2, wide, high);
    // Only of the planets just left and next: others would slide past the edge half read.
    const name = scene.names.slice(frame.leg, frame.leg + 3).find((one) => one.n === n)?.name;
    if (name && globe > 26) {
      const low = y(seen.y) + globe + 26;
      // Low down it would run into the words at the foot, which say the same.
      draw.globalAlpha *= clamp((globe - 26) / 24) * frame.close * clamp((height - FOOT - low) / 30);
      draw.font = `600 17px ${scene.font}`;
      draw.textAlign = "center";
      draw.fillStyle = "#fff";
      draw.fillText(name, x(seen.x), low);
    }
  }
  draw.globalAlpha = 1;

  if (!ship) return;
  const [here, ahead] = [see(frame.ship), see({ x: frame.ship.x + frame.nose.x, y: frame.ship.y + frame.nose.y, z: frame.ship.z + frame.nose.z })];
  const turn = Math.atan2(ahead.y - here.y, ahead.x - here.x);
  // Seen from behind a rocket looks short.
  const flat = Math.min(1, Math.hypot(ahead.x - here.x, ahead.y - here.y) / here.scale);
  const long = 1 - frame.close * (1 - Math.max(0.5, flat));
  const large = (10.5 + frame.close * 15) * place.unit;
  ship.style.opacity = isHidden(see, frame.ship) ? "0" : "";
  ship.style.width = `${10.5 * place.unit}px`;
  ship.style.transform = `translate(${x(here.x)}px, ${y(here.y)}px) translate(-50%, -50%) rotate(${turn}rad) scale(${(large / (10.5 * place.unit)) * long}, ${large / (10.5 * place.unit)})`;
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

/** Flown: one line. Still ahead: dashes that grow as they come near. */
function drawWay(draw: CanvasRenderingContext2D, { tracks, here }: Scene, frame: Frame, see: ReturnType<typeof eyeOf>, x: (v: number) => number, y: (v: number) => number): void {
  draw.strokeStyle = "#fff";
  draw.lineCap = "round";
  tracks.forEach((track, leg) => {
    const flown = leg < (here ?? frame.leg);
    for (let i = 1; i < track.length; i++) {
      if (!flown && i % 2 === 0) continue;
      const [a, b] = [see(track[i - 1]), see(track[i])];
      if (a.depth < 3 || b.depth < 3) continue;
      draw.globalAlpha = (flown ? 0.4 : 0.75) * clamp((Math.min(a.depth, b.depth) - 3) / 12);
      draw.lineWidth = Math.min(3, Math.max(1.2, 60 / a.depth));
      draw.beginPath();
      draw.moveTo(x(a.x), y(a.y));
      draw.lineTo(x(b.x), y(b.y));
      draw.stroke();
    }
  });
  draw.globalAlpha = 1;
}
