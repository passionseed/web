"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import type { JSX } from "react";

import { type IntroArt, MAP_INTRO } from "@/lib/content/shift-high";
import type { BodyId } from "@/lib/shift-high/bodies";
import { ZONES } from "@/lib/shift-high/sky";

import { highAnuphan } from "@/components/shift/high/fonts";

import { BeltRock, Body } from "./Bodies";
import s from "./sky.module.css";
import { ShipUse } from "./shipArt";

/** Seen once per browser; the link above the sky opens it again. */
export const INTRO_SEEN_KEY = "shift-high:map-intro";

/*
 * The pictures are the map's own art at a small size. Their clips (BodyDefs) live in the sky's SVG,
 * which is always on the page under the intro, so they are not drawn a second time here.
 */

/** The first planet of each zone, in order: Earth, Jupiter, Uranus, Pluto. */
const ZONE_BODIES: BodyId[] = ["earth", "jupiter", "uranus", "pluto"];

function ZonesArt() {
  const xs = [44, 128, 212, 296];
  return (
    <svg className={s.introArt} viewBox="0 0 340 170" aria-hidden="true">
      <path className={s.introRoute} d="M44 72 H 296" />
      {ZONE_BODIES.map((id, i) => (
        <g key={id}>
          <Body id={id} x={xs[i]} y={72} r={id === "jupiter" ? 34 : 28} />
          <text className={s.introLabel} x={xs[i]} y={136} textAnchor="middle">
            {ZONES[i].name}
          </text>
          {ZONES[i].gloss && (
            <text className={s.introGloss} x={xs[i]} y={156} textAnchor="middle">
              {ZONES[i].gloss}
            </text>
          )}
        </g>
      ))}
    </svg>
  );
}

/** Twelve stops on one winding line, the three belts across it, and a rocket on its way. */
const STOPS = Array.from({ length: 12 }, (_, i) => ({ x: Math.round(18 + i * 27.6), y: Math.round(88 + 34 * Math.sin(i * 0.85)) }));
/** A belt lies after stations 4, 6 and 8, between two zones. */
const BELT_AFTER: [1 | 2 | 3, number][] = [
  [1, 4],
  [2, 6],
  [3, 8],
];

function RouteArt() {
  const line = `M${STOPS.map((p) => `${p.x} ${p.y}`).join(" L ")}`;
  const a = STOPS[1];
  const b = STOPS[2];
  const heading = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
  return (
    <svg className={s.introArt} viewBox="0 0 340 170" aria-hidden="true">
      <path className={s.introRoute} d={line} />
      {BELT_AFTER.map(([belt, after]) => {
        const x = (STOPS[after - 1].x + STOPS[after].x) / 2;
        return (
          <g key={belt}>
            {[-46, -22, 4, 30, 52].map((dy, k) => (
              <BeltRock key={dy} belt={belt} x={x + (k % 2 ? 5 : -5)} y={88 + dy} size={belt === 3 ? 7 : 9} turn={k * 37} variant={k} />
            ))}
          </g>
        );
      })}
      {STOPS.map((p, i) => (
        <circle key={i} className={s.introStop} cx={p.x} cy={p.y} r={i === 0 ? 7 : 4.5} />
      ))}
      <g transform={`translate(${(a.x + b.x) / 2} ${(a.y + b.y) / 2 - 2}) rotate(${heading.toFixed(1)})`}>
        <ShipUse length={80} />
      </g>
    </svg>
  );
}

/** The team's own place: a planet with the gold lamp in its orbit, signalling, and the rocket parked by it. */
function MentorArt() {
  return (
    <svg className={s.introArt} viewBox="0 0 340 170" aria-hidden="true">
      <circle className={s.orbit} cx={150} cy={88} r={66} />
      <Body id="mars" x={150} y={88} r={42} />
      <g transform="translate(197 41)">
        <circle className={s.introSignal} r={26} />
        <circle className={s.introSignal} r={17} />
        <circle className={s.beaconHalo} r={10} />
        <circle className={s.beacon} r={6} />
        <circle className={s.beaconCore} r={2.6} />
      </g>
      <g transform="translate(262 112) rotate(-150)">
        <ShipUse length={74} />
      </g>
    </svg>
  );
}

const ART: Record<IntroArt, () => JSX.Element> = { zones: ZonesArt, route: RouteArt, mentor: MentorArt };

const noSubscribe = () => () => undefined;
const bodyOf = () => document.body;
const noBody = () => null;

/**
 * Three short cards before the map: the four stages, the map of 12 stations, and that each team
 * gets its own path. Swiped with the browser's own scroll snapping (no script runs while a finger
 * moves); which card is showing is read once a card settles, not per frame.
 */
export function SkyIntro({ open, onClose }: { open: boolean; onClose: () => void }) {
  // Drawn straight into <body>, so it covers the whole screen, the site's header included (Big,
  // 21 Dec: "the onboarding thing should fill the navbar too"). Inside the page it sat in the
  // page's own stacking context, under the header. Only in the browser: the server draws nothing,
  // and hydration matches it before the portal appears.
  const host = useSyncExternalStore(noSubscribe, bodyOf, noBody);
  const [at, setAt] = useState(0);
  const track = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDivElement>(null);
  const steps = MAP_INTRO.steps;
  const last = at === steps.length - 1;
  const shut = useRef(onClose);
  useEffect(() => {
    shut.current = onClose;
  });

  // Each opening starts at the first card, with the focus inside. The page under it is held still
  // by touch-action and by eating the wheel here, not by hiding the page's overflow: that would
  // let the page's planet snapping move it when the intro closes.
  useEffect(() => {
    const el = dialog.current;
    if (!open || !el) return;
    track.current?.scrollTo({ left: 0 });
    setAt(0);
    el.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") shut.current();
    };
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      window.removeEventListener("keydown", onKey);
      el.removeEventListener("wheel", onWheel);
    };
    // `host`: the dialog only exists once the portal has mounted.
  }, [open, host]);

  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const seen = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) if (entry.isIntersecting) setAt(Number((entry.target as HTMLElement).dataset.step));
      },
      { root: el, threshold: 0.6 },
    );
    for (const card of el.children) seen.observe(card);
    return () => seen.disconnect();
  }, [host]);

  const go = (i: number) => {
    const el = track.current;
    if (!el) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollTo({ left: i * el.clientWidth, behavior: still ? "auto" : "smooth" });
  };

  if (!host) return null;
  return createPortal(
    <div
      ref={dialog}
      className={`${s.intro} ${highAnuphan.variable}`}
      data-open={open ? "true" : "false"}
      role="dialog"
      aria-modal="true"
      aria-label={MAP_INTRO.reopen}
      aria-hidden={!open}
      inert={!open}
      tabIndex={-1}
    >
      <div className={s.introTop}>
        <span className={s.introCount}>{`${at + 1}/${steps.length}`}</span>
        <button type="button" className={s.introSkip} onClick={onClose}>
          {MAP_INTRO.skip}
        </button>
      </div>

      <div ref={track} className={s.introTrack}>
        {steps.map((step, i) => {
          const Art = ART[step.art];
          return (
            <section key={step.title} className={s.introCard} data-step={i} aria-label={`${i + 1} จาก ${steps.length}`}>
              <Art />
              <h2 className={s.introTitle}>{step.title}</h2>
              {step.note && <p className={s.introNote}>{step.note}</p>}
            </section>
          );
        })}
      </div>

      <div className={s.introFoot}>
        <div className={s.introDots} aria-hidden="true">
          {steps.map((step, i) => (
            <i key={step.title} data-on={i === at ? "true" : "false"} />
          ))}
        </div>
        <button type="button" className={`${s.btn} ${s.introNext}`} onClick={() => (last ? onClose() : go(at + 1))}>
          {last ? MAP_INTRO.done : MAP_INTRO.next}
        </button>
      </div>
    </div>,
    host,
  );
}
