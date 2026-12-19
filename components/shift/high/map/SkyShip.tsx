"use client";

import { memo, useEffect, useRef } from "react";

import { beltField, beltWeave, orbitRadius, parkPose, shipPose, type Sky } from "@/lib/shift-high/sky";

import { onSkyFrame, requestSkyFrame, trackBox } from "./frame";
import { SHIP_ART_ID } from "./shipArt";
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

/** The rocket's drawn length in sky units; its art is 280 by 80, nose to the right. */
export const SHIP_W = 58;

/**
 * The team's station: a lamp in its planet's orbit. Still, so it lives in the sky's own SVG.
 */
export function SkyBeacon({ sky, station }: { sky: Sky; station: number | null }) {
  const home = sky.planets.find((p) => p.n === station);
  if (!home) return null;
  return (
    <g aria-hidden="true" transform={`translate(${home.x + orbitRadius(home) * 0.707} ${home.y - orbitRadius(home) * 0.707})`}>
      <circle className={s.beaconHalo} r={9} />
      <circle className={s.beacon} r={5} />
      <circle className={s.beaconCore} r={2.2} />
    </g>
  );
}

/**
 * The rocket travels with the reader: it sits on the route at the point that is in the middle of
 * the screen, so scrolling flies it out and back (round each planet, weaving through each belt,
 * facing the way it goes). Tap a station, a skill or a belt and it flies there instead and waits,
 * so it is always where the open sheet is talking about. Where the team really is stays marked by
 * a lamp in that planet's orbit (SkyBeacon).
 *
 * It is the /shift-high brand rocket (drawn once per page, see SkyDefs), in its own small layer
 * over the sky rather than inside the sky's SVG: moving it is then a compositor job, so the sky and
 * its words are never repainted as it flies (WebKit repaints an SVG wherever a child moves). The
 * layer is moved and the art inside it turned, both GPU transforms; a label riding along stays level.
 * No React render while it moves. Readers who ask for less motion get it parked at the team's
 * station (or Earth).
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
  /** Written over a rocket that is not the reader's own (signed out). */
  sample?: string;
}) {
  const layer = useRef<HTMLDivElement>(null);
  const art = useRef<SVGSVGElement>(null);
  const rest = parkPose(sky.planets.find((p) => p.n === station) ?? sky.planets[0]);
  const target = useRef<Spot | null>(null);

  useEffect(() => {
    target.current = spotFor(sky, goto);
    requestSkyFrame();
  }, [sky, goto]);

  useEffect(() => {
    const el = layer.current;
    const spin = art.current;
    const stage = el?.parentElement;
    if (!el || !spin || !stage) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    // The stage is exactly as wide as the sky; its top is the sky's top.
    const box = trackBox(stage, sky.w);
    const parked = parkPose(sky.planets.find((p) => p.n === station) ?? sky.planets[0]);
    let at: Spot | null = null;
    let k = 0;
    let moved = "";
    let turned = "";
    const write = (p: Spot) => {
      const scale = box.scale();
      if (scale !== k) {
        k = scale;
        el.style.setProperty("--k", String(k));
      }
      // Measured from where the server drew it, so the first paint and the first frame agree.
      const to = `translate3d(${((p.x - rest.x) * k).toFixed(1)}px, ${((p.y - rest.y) * k).toFixed(1)}px, 0)`;
      const face = `rotate(${p.heading.toFixed(1)}deg)`;
      if (to !== moved) el.style.transform = moved = to;
      if (face !== turned) spin.style.transform = turned = face;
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
  }, [sky, station, rest.x, rest.y]);

  return (
    <div
      ref={layer}
      className={s.ship}
      aria-hidden="true"
      style={{ left: `${((rest.x / sky.w) * 100).toFixed(3)}%`, top: `${((rest.y / sky.h) * 100).toFixed(3)}%` }}
    >
      <svg ref={art} className={s.craft} viewBox="-30 0 280 80" style={{ transform: `rotate(${rest.heading}deg)` }}>
        <use href={`#${SHIP_ART_ID}`} x={-30} y={0} width={280} height={80} />
      </svg>
      {sample && <span className={s.sample}>{sample}</span>}
    </div>
  );
});
