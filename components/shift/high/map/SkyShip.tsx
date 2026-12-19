"use client";

import { memo, useEffect, useRef } from "react";

import { beltField, beltWeave, orbitRadius, parkPose, shipPose, type Sky } from "@/lib/shift-high/sky";

import { onSkyFrame, requestSkyFrame, trackBox } from "./frame";
import s from "./sky.module.css";

/** How much of the gap to where it should be the ship closes each frame: enough to smooth a phone's momentum scroll. */
const EASE = 0.18;

type Spot = { x: number; y: number; heading: number };

/** Where the rocket goes for a tapped station, skill or belt: into the planet's orbit, beside the moon, or onto the gate. */
function spotFor(sky: Sky, id: string | null): Spot | null {
  if (!id) return null;
  const moon = sky.moons.find((m) => m.id === id);
  // Just left of the moon, nose toward it.
  if (moon) return { x: moon.x - 34, y: moon.y, heading: 0 };
  const n = Number(id.slice(1));
  if (id.startsWith("s")) {
    const planet = sky.planets.find((p) => p.n === n);
    return planet ? parkPose(planet) : null;
  }
  if (id.startsWith("b")) {
    const belt = sky.belts.find((b) => b.n === n);
    return belt ? { x: beltField(belt).x - 70, y: beltField(belt).y - 34, heading: 30 } : null;
  }
  return null;
}

/**
 * The rocket, drawn flat like the planets (the map's own rocket: white hull, red nose and fins),
 * so it needs no filter to show on a dark sky. Its middle is at (0, 0) and its nose points along +x.
 */
export function Craft() {
  return (
    <g>
      <path d="M-20 -3.6 L -33 0 L -20 3.6 Z" fill="#ffd34d" />
      <path d="M-20 -2 L -27 0 L -20 2 Z" fill="#fff6cf" />
      <path d="M-21 -5 L -28 -14 L -17 -14 L -8 -5 Z M-21 5 L -28 14 L -17 14 L -8 5 Z" fill="#f5132f" />
      <path d="M-21 -6.5 H 6 C 15 -6.5, 21 -3, 25 0 C 21 3, 15 6.5, 6 6.5 H -21 Z" fill="#f4f6ff" />
      <path d="M-21 0 H 25 C 21 3, 15 6.5, 6 6.5 H -21 Z" fill="#c9d1ee" />
      <path d="M9 -6.3 C 16 -6, 21 -3, 25 0 C 21 3, 16 6, 9 6.3 Z" fill="#f5132f" />
      <circle cx={0} cy={0} r={4.2} fill="#06166a" />
      <circle cx={0} cy={0} r={2.7} fill="#5b82f0" />
    </g>
  );
}

/**
 * The rocket travels with the reader: it sits on the route at the point that is in the middle of
 * the screen, so scrolling flies it out and back (round each planet, weaving through each belt,
 * facing the way it goes). Tap a station, a skill or a belt and it flies there instead and waits,
 * so it is always where the open sheet is talking about. Where the team really is stays marked by
 * a small lamp in that planet's orbit.
 *
 * One transform per frame, written straight on the element and eased; no React render while it
 * moves. Readers who ask for less motion get the rocket parked at the team's station (or Earth).
 */
export const SkyShip = memo(function SkyShip({
  sky,
  station,
  goto,
  sample,
}: {
  sky: Sky;
  station: number | null;
  goto: string | null;
  /** Written over a rocket that is not the reader's own (signed out), and stays upright as it turns. */
  sample?: string;
}) {
  const flying = useRef<SVGGElement>(null);
  const turning = useRef<SVGGElement>(null);
  const home = sky.planets.find((p) => p.n === station);
  const rest = parkPose(home ?? sky.planets[0]);
  const target = useRef<Spot | null>(null);

  useEffect(() => {
    target.current = spotFor(sky, goto);
    requestSkyFrame();
  }, [sky, goto]);

  useEffect(() => {
    const el = flying.current;
    const spin = turning.current;
    const svg = el?.ownerSVGElement;
    if (!el || !spin || !svg) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    const box = trackBox(svg, sky.w);
    const parked = parkPose(sky.planets.find((p) => p.n === station) ?? sky.planets[0]);
    let at: Spot | null = null;
    const write = (p: Spot) => {
      // Moved and turned apart, so a label riding along stays level.
      el.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`;
      spin.style.transform = `rotate(${p.heading.toFixed(1)}deg)`;
    };
    const stop = onSkyFrame((scrollY, viewH) => {
      const sent = target.current;
      if (still.matches) {
        at = sent ?? parked;
        write(at);
        return;
      }
      let want: Spot;
      if (sent) want = sent;
      else {
        const pose = shipPose(sky.planets, box.skyY(scrollY, viewH));
        // Inside a belt it drifts from side to side, picking its way between the rocks.
        const weave = pose.orbiting ? 0 : beltWeave(sky.belts, pose.y);
        want = { x: pose.x + weave, y: pose.y, heading: pose.heading - weave * 1.2 };
      }
      if (!at) at = want;
      const dx = want.x - at.x;
      const dy = want.y - at.y;
      const far = Math.hypot(dx, dy);
      // On its way somewhere it faces where it is going; once there it turns to its resting heading.
      const face = far > 14 ? (Math.atan2(dy, dx) * 180) / Math.PI : want.heading;
      const turn = ((face - at.heading + 540) % 360) - 180;
      at = { x: at.x + dx * EASE, y: at.y + dy * EASE, heading: at.heading + turn * 0.25 };
      write(at);
      if (far > 0.5 || Math.abs(turn) > 1) requestSkyFrame();
    });
    still.addEventListener("change", requestSkyFrame);
    return () => {
      stop();
      box.stop();
      still.removeEventListener("change", requestSkyFrame);
    };
  }, [sky, station]);

  return (
    <g className={s.ship} aria-hidden="true">
      {home && (
        // The team's station: a lamp in the planet's orbit.
        <g transform={`translate(${home.x + orbitRadius(home) * 0.707} ${home.y - orbitRadius(home) * 0.707})`}>
          <circle className={s.beaconHalo} r={9} />
          <circle className={s.beacon} r={5} />
          <circle className={s.beaconCore} r={2.2} />
        </g>
      )}
      <g ref={flying} className={s.craft} style={{ transform: `translate(${rest.x}px, ${rest.y}px)` }}>
        <g ref={turning} style={{ transform: `rotate(${rest.heading}deg)` }}>
          <Craft />
        </g>
        {sample && (
          <text className={s.sample} y={-24} textAnchor="middle">
            {sample}
          </text>
        )}
      </g>
    </g>
  );
});
