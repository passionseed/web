"use client";

import { useEffect, useRef } from "react";

import { beltWeave, orbitRadius, shipPose, type Sky } from "@/lib/shift-high/sky";

import s from "./sky.module.css";

/** The ship's drawn length in sky units; its art is 280 by 80, nose to the right. */
const SHIP_W = 58;
const SCALE = SHIP_W / 280;
/** How much of the gap to where it should be the ship closes each frame: enough to smooth a phone's momentum scroll. */
const EASE = 0.2;

/**
 * The rocket travels with the reader. It sits on the route at the point that is in the middle of
 * the screen, so scrolling down flies it outward (once round each planet, a slingshot to the next,
 * a weave through each belt, always facing the way it goes) and scrolling up flies it back.
 *
 * Where the team really is stays marked: a small beacon parked in that planet's orbit.
 *
 * The flight is moved straight on the element with a transform, once per frame, eased toward where
 * the scroll says it should be. Readers who ask for less motion get the rocket parked at the team's
 * station (or at Earth when there is none), and a beacon that does not circle.
 */
export function SkyShip({ sky, station, artId }: { sky: Sky; station: number | null; artId: string }) {
  const flying = useRef<SVGGElement>(null);
  const home = sky.planets.find((p) => p.n === station);
  const base = home ?? sky.planets[0];
  // Parked: half way round its planet. Also where it is drawn before the first scroll is measured.
  const rest = shipPose(sky.planets, base.y + 9999, base.n);

  useEffect(() => {
    const el = flying.current;
    const svg = el?.ownerSVGElement;
    if (!el || !svg) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    let at: number | null = null;
    const step = () => {
      frame = 0;
      if (still.matches) {
        el.setAttribute("transform", `translate(${rest.x} ${rest.y}) rotate(${rest.heading})`);
        at = null;
        return;
      }
      const box = svg.getBoundingClientRect();
      if (!box.width) return;
      // The point of the sky that is in the middle of the screen.
      const want = ((window.innerHeight / 2 - box.top) * sky.w) / box.width;
      at = at === null ? want : at + (want - at) * EASE;
      const pose = shipPose(sky.planets, at);
      // Inside a belt it drifts from side to side, picking its way between the rocks.
      const weave = pose.orbiting ? 0 : beltWeave(sky.belts, pose.y);
      el.setAttribute("transform", `translate(${(pose.x + weave).toFixed(1)} ${pose.y.toFixed(1)}) rotate(${(pose.heading - weave * 1.2).toFixed(1)})`);
      // Keep going until it has caught up with the scroll.
      if (Math.abs(want - at) > 0.5) frame = window.requestAnimationFrame(step);
    };
    const queue = () => {
      if (!frame) frame = window.requestAnimationFrame(step);
    };
    queue();
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", queue);
    still.addEventListener("change", queue);
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", queue);
      window.removeEventListener("resize", queue);
      still.removeEventListener("change", queue);
    };
  }, [sky, rest.x, rest.y, rest.heading]);

  return (
    <g className={s.ship} aria-hidden="true">
      {home && (
        // The team's station: a lamp on a short mast, going slowly round the planet.
        <g transform={`translate(${home.x} ${home.y})`}>
          <g className={s.orbiting}>
            <g transform={`translate(${-orbitRadius(home)} 0)`}>
              <circle className={s.beaconHalo} r={9} />
              <circle className={s.beacon} r={5} />
              <circle className={s.beaconCore} r={2.2} />
            </g>
          </g>
        </g>
      )}
      <g ref={flying} transform={`translate(${rest.x} ${rest.y}) rotate(${rest.heading})`}>
        <use href={`#${artId}`} x={-140 * SCALE} y={-40 * SCALE} width={SHIP_W} height={80 * SCALE} />
      </g>
    </g>
  );
}
