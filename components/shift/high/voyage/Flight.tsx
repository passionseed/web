"use client";

import { type ReactNode, type RefObject, useCallback, useEffect, useRef, useState } from "react";

import { Rocket } from "@/components/request-for-winners/theme-test/Rocket";
import { planetOf } from "@/lib/content/shift-high/voyage";
import { rocketColors } from "@/lib/shift-high/rocket";
import { flightOf, FRAMES_A_SECOND, placeName, type Room, type Trip } from "@/lib/shift-high/voyageFlight";
import type { Way } from "@/lib/shift-high/voyageMap";
import type { Stretch } from "@/lib/shift-high/voyageScene";

import f from "./flight.module.css";
import { FOOT, type Frame2D, paint, picturesFor, placeOf, sceneFor } from "./flightPaint";
import { ReadMore } from "./ReadMore";
import sky from "./sky.module.css";
import { isStill } from "./still";

/** The fade into the map, as long as flight.module.css says. */
const LEAVE = 700;

/** What there is to read where the ship waits, and the button that ends the wait. `onGo`: leads somewhere else instead of flying on. */
export type Stop = { /** The planet, for a screen reader. */ name: string; body: ReactNode; /** The whole story, one tap away. */ more?: { title: string; body: ReactNode }; button: string; onGo?: () => void };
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
  /** Reading over the flight: what is under it is neither drawn nor in reach. */
  const [reading, setReading] = useState(false);
  const covered = useRef(false);
  const read = useCallback((open: boolean) => {
    covered.current = open;
    setReading(open);
  }, []);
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
    let run: (() => void) | null = null;
    let request = 0;
    let timeout = 0;
    void picturesFor(way, stretch).then((pictures) => {
      if (stopped) return;
      setState("flying");
      const scene = sceneFor(way, pictures);
      let i = 0;
      let halt = 0;
      const last = frames.length - 1;
      /** Seconds the picture has been alive, also at a stop. With less motion it stays 0. */
      let clock = 0;
      const show = () => paint(draw, ship.current, placeOf(frame?.current), frames[i], scene, trip.kind !== "hop", clock);
      repaint = show;
      const leave = () => {
        // The home sky comes in by itself. Only the map is faded into.
        if (trip.kind === "hop") return done.current();
        setState("leaving");
        timeout = window.setTimeout(() => done.current(), LEAVE);
      };
      const arrive = (at: number): void => {
        i = at;
        show();
        setLeg(frames[i].leg);
        waiting = i === holds[halt];
        if (!waiting) return i === last ? leave() : undefined;
        setStop(halt);
        flyOn.current = () => {
          // Once: a quick second tap must not start a second flight.
          flyOn.current = () => {};
          setStop(null);
          halt += 1;
          waiting = false;
          if (i === last) return leave();
          // Nothing moves with less motion: straight to the next stop.
          if (isStill()) arrive(holds[halt] ?? last);
        };
      };
      let waiting = false;
      let time = 0;
      let before = performance.now();
      let odd = false;
      const tick = (now: number) => {
        // A phone that stalls picks up where it was, and does not jump. The first frame may carry a time before the start.
        const passed = Math.min(0.05, Math.max(0, now - before) / 1000);
        before = now;
        clock += passed;
        request = requestAnimationFrame(tick);
        odd = !odd;
        // At a stop it only breathes: half as many pictures are enough.
        if (waiting || i === last) return odd && !covered.current ? show() : undefined;
        time += passed;
        const until = holds[halt] ?? last;
        i = Math.round(time * FRAMES_A_SECOND);
        if (i < until) {
          show();
          setLeg(frames[i].leg);
          return;
        }
        time = until / FRAMES_A_SECOND;
        arrive(until);
      };
      if (isStill()) return arrive(holds[halt] ?? last);
      run = () => {
        cancelAnimationFrame(request);
        // Nothing is drawn while nobody looks.
        if (document.hidden) return;
        before = performance.now();
        request = requestAnimationFrame(tick);
      };
      run();
    });
    // With less motion nothing is drawn while the ship waits, but a turned phone has a new screen to fill.
    const resize = () => repaint?.();
    const look = () => run?.();
    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", look);
    return () => {
      stopped = true;
      cancelAnimationFrame(request);
      window.clearTimeout(timeout);
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", look);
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
          <div id="stop" className={f.words} inert={reading}>
            {here.body}
          </div>
          {here.more && (
            <ReadMore title={here.more.title} onOpen={read}>
              {here.more.body}
            </ReadMore>
          )}
          <div className={f.go} inert={reading}>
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

/** Where the room for the words begins at a stop: planet and rocket share what is above. The usual words take under 348 pixels. */
const wordsFrom = () => Math.round(Math.max(236, Math.min(window.innerHeight * 0.52, window.innerHeight - 348, 480)));
/** Room for the name over a planet is in the flight's own sums; this is only the edge of the screen. And half a rocket all around. */
const EDGE = { top: 34, side: 50, rocket: 34 };
function roomOn({ x, y, unit }: Frame2D): Room {
  const half = Math.min(window.innerWidth, 640) / 2;
  const sides = { left: (window.innerWidth / 2 - half + EDGE.side - x) / unit, right: (window.innerWidth / 2 + half - EDGE.side - x) / unit, top: (EDGE.top - y) / unit };
  return {
    flying: { ...sides, bottom: (window.innerHeight - FOOT - EDGE.rocket * 2 - y) / unit },
    waiting: { ...sides, bottom: (wordsFrom() - EDGE.rocket - 8 - y) / unit },
    globe: Math.min(92, 54 + Math.max(0, window.innerHeight - 640) * 0.18) / unit,
    tail: 80 / unit,
  };
}
