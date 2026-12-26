"use client";

import { memo, useEffect, useRef } from "react";

import { beltField, beltWeave, orbitRadius, parkPose, shipPose, type Sky, type SkyPlanet } from "@/lib/shift-high/sky";

import { onSkyFrame, requestSkyFrame, trackBox } from "./frame";
import { SHIP_ART_ID, ShipUse } from "./shipArt";
import s from "./sky.module.css";
import { width } from "./text";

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

/** The docked ship's length in sky units, and the longest name its tag shows before it is cut. */
const DOCK_W = 54;
const TAG_MAX = 16;

/** Where the docked ship sits: in its planet's orbit, at the upper left, clear of the words and moons on the right. */
export function dockPoint(home: Pick<SkyPlanet, "x" | "y" | "r">) {
  const ro = orbitRadius(home) * 0.707 + 6;
  return { x: round1(home.x - ro), y: round1(home.y - ro) };
}

const round1 = (v: number) => Math.round(v * 10) / 10;

/**
 * Home: the team's own ship, docked in its station's orbit with a small tag (the project's name,
 * or "ยานของเรา"). It is the brand rocket and it never moves, so it lives in the sky's own SVG;
 * the craft that follows the scroll is a small probe, so the docked ship reads as home.
 */
export function SkyDock({ sky, station, name, danger = false, letter = 7.4 }: { sky: Sky; station: number | null; name: string; danger?: boolean; /** How wide one letter of the tag is, for a map that sets it larger. */ letter?: number }) {
  const home = sky.planets.find((p) => p.n === station);
  if (!home) return null;
  if (danger) return <BlackHoleDock sky={sky} home={home} name={name} />;
  const at = dockPoint(home);
  const text = width(name) > TAG_MAX ? `${[...name].slice(0, TAG_MAX).join("")}…` : name;
  const tagW = Math.round(width(text) * letter + 20);
  const tagX = Math.max(6, at.x - tagW / 2);
  return (
    <g data-dock="" aria-label={`${name} จอดอยู่ที่สถานี ${home.n}`} role="img">
      <circle className={s.dockHalo} cx={at.x} cy={at.y} r={30} />
      <g transform={`translate(${at.x} ${at.y}) rotate(-38)`}>
        <ShipUse length={DOCK_W} />
      </g>
      <g transform={`translate(${tagX} ${at.y - 50})`}>
        <rect className={s.dockTag} width={tagW} height={22} rx={11} />
        <text className={s.dockName} x={tagW / 2} y={15.5} textAnchor="middle">
          {text}
        </text>
      </g>
    </g>
  );
}

const HOLE_R = 24;

/**
 * The black hole's middle: its own patch of sky on the far right, halfway down to the next
 * station, clear of every planet, its name and the route (Big, 21 Dec: "not that close to the planets").
 */
export function holePoint(sky: Pick<Sky, "w" | "planets">, home: Pick<SkyPlanet, "y" | "n">) {
  const next = sky.planets.find((p) => p.n === home.n + 1);
  const y = next ? (home.y + next.y) / 2 : home.y + 120;
  return { x: round1(sky.w - HOLE_R - 28), y: round1(y) };
}

/**
 * The danger zone (PS-343), drawn as a black hole (หลุมดำ): a stuck or pivoting team parks its
 * ship in it so mentors see it first. Deck copy: "จอดยานที่หลุมดำ พี่จะเห็นแล้วเข้าไปช่วย".
 * A dark core with a thin ember disc, the ship nose-in at its edge, and a dotted line back to
 * the station the team was at.
 */
function BlackHoleDock({ sky, home, name }: { sky: Sky; home: Pick<SkyPlanet, "x" | "y" | "r" | "n">; name: string }) {
  const at = holePoint(sky, home);
  const label = "ติดอยู่ที่หลุมดำ";
  const tagW = Math.round(width(label) * 7.4 + 20);
  const tagX = Math.min(sky.w - tagW - 6, Math.max(6, at.x - tagW / 2));
  // From under the planet (clear of the station's words on its right), curving out to the hole.
  const from = { x: round1(home.x + home.r * 0.7), y: round1(home.y + home.r * 0.7 + 6) };
  const to = { x: at.x - HOLE_R - 12, y: at.y };
  const line = `M${from.x},${from.y} C${from.x + 20},${from.y + 60} ${to.x - 90},${to.y} ${to.x},${to.y}`;
  return (
    <g data-dock="" data-danger="" aria-label={`${name} จอดอยู่ที่หลุมดำ ออกมาจากสถานี ${home.n}`} role="img">
      <path className={s.holeLine} d={line} />
      <circle className={s.holeGlow} cx={at.x} cy={at.y} r={HOLE_R + 10} />
      <ellipse className={s.holeDisc} cx={at.x} cy={at.y} rx={HOLE_R + 8} ry={(HOLE_R + 8) * 0.34} transform={`rotate(-18 ${at.x} ${at.y})`} />
      <circle className={s.holeCore} cx={at.x} cy={at.y} r={HOLE_R * 0.62} />
      <g transform={`translate(${at.x - HOLE_R * 0.95} ${at.y - HOLE_R * 0.35}) rotate(15)`}>
        <ShipUse length={DOCK_W * 0.72} />
      </g>
      <g transform={`translate(${tagX} ${at.y + HOLE_R + 14})`}>
        <rect className={s.dockTag} width={tagW} height={22} rx={11} />
        <text className={s.dockName} x={tagW / 2} y={15.5} textAnchor="middle">
          {label}
        </text>
      </g>
    </g>
  );
}

/** The probe that follows the reader once the team has a docked ship: small, white, two panels, nose to the right. */
function ProbeArt() {
  return (
    <svg className={s.probe} viewBox="-14 -8 28 16" aria-hidden="true">
      <circle cx={-10} r={2.4} fill="#ffb36b" opacity={0.85} />
      <rect x={-6} y={-7.5} width={7} height={4.6} rx={0.8} fill="#9fb4ff" />
      <rect x={-6} y={2.9} width={7} height={4.6} rx={0.8} fill="#9fb4ff" />
      <path d="M-2.5 -3v6" stroke="#fff" strokeWidth={1.2} />
      <rect x={-8} y={-3} width={11} height={6} rx={3} fill="#fff" />
      <path d="M3 -4.5a5 5 0 0 1 0 9" fill="none" stroke="#fff" strokeWidth={1.6} strokeLinecap="round" />
      <circle cx={8.5} r={1.3} fill="#fff" />
    </svg>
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
  probe = false,
}: {
  sky: Sky;
  station: number | null;
  goto: string | null;
  /** Written over a rocket that is not the reader's own (signed out). */
  sample?: string;
  /** Drawn as a small probe rather than the rocket: when the team's own ship is docked at its station. */
  probe?: boolean;
}) {
  const layer = useRef<HTMLDivElement>(null);
  const art = useRef<HTMLDivElement>(null);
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
      <div ref={art} className={probe ? s.probeTurn : s.craft} style={{ transform: `rotate(${rest.heading}deg)` }}>
        {probe ? (
          <ProbeArt />
        ) : (
          <svg viewBox="-30 0 280 80">
            <use href={`#${SHIP_ART_ID}`} x={-30} y={0} width={280} height={80} />
          </svg>
        )}
      </div>
      {sample && <span className={s.sample}>{sample}</span>}
    </div>
  );
});
