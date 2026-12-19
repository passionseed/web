"use client";

import { useEffect, useRef, useState } from "react";

import { beltWeave, orbitRadius, PARK_AT, shipPose, type Sky } from "@/lib/shift-high/sky";

import s from "./sky.module.css";

/** The ship's drawn length in sky units; its art is 280 by 80, nose to the right. */
const SHIP_W = 58;
const SCALE = SHIP_W / 280;

/** The rocket with its middle at (0, 0), nose along +x. */
function Craft({ artId }: { artId: string }) {
  return <use href={`#${artId}`} x={-140 * SCALE} y={-40 * SCALE} width={SHIP_W} height={80 * SCALE} />;
}

/**
 * The team's ship. As the page scrolls it flies the route like a spacecraft: once round each planet,
 * then a slingshot out to the next, always facing the way it is going. It stops at its own station
 * and stays in orbit there. Until the page has scrolled, and for readers who ask for less motion,
 * it is simply parked at its station.
 *
 * The flight is moved straight on the element, once per frame, with no re-render.
 */
export function SkyShip({ sky, station, artId }: { sky: Sky; station: number; artId: string }) {
  const flying = useRef<SVGGElement>(null);
  const [parked, setParked] = useState(true);
  const home = sky.planets.find((p) => p.n === station);

  useEffect(() => {
    const el = flying.current;
    const svg = el?.ownerSVGElement;
    if (!el || !svg) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    const place = () => {
      frame = 0;
      if (still.matches) {
        setParked(true);
        return;
      }
      const box = svg.getBoundingClientRect();
      if (!box.width) return;
      // The point of the sky that is in the middle of the screen.
      const y = ((window.innerHeight / 2 - box.top) * sky.w) / box.width;
      const pose = shipPose(sky.planets, y, station);
      // Inside a belt it drifts from side to side, picking its way between the rocks.
      const weave = pose.orbiting ? 0 : beltWeave(sky.belts, pose.y);
      el.setAttribute("transform", `translate(${pose.x + weave} ${pose.y}) rotate(${pose.heading - weave * 1.2})`);
      setParked(pose.orbiting === station && pose.turn >= PARK_AT);
    };
    const queue = () => {
      if (!frame) frame = window.requestAnimationFrame(place);
    };
    place();
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", queue);
    still.addEventListener("change", queue);
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", queue);
      window.removeEventListener("resize", queue);
      still.removeEventListener("change", queue);
    };
  }, [sky, station]);

  if (!home) return null;
  // Parked: half way round, where the flight leaves it, then slowly on round the planet.
  const rest = shipPose(sky.planets, home.y + 9999, station);
  return (
    <g className={s.ship} aria-hidden="true">
      <g ref={flying} transform={`translate(${rest.x} ${rest.y}) rotate(${rest.heading})`} style={{ visibility: parked ? "hidden" : "visible" }}>
        <Craft artId={artId} />
      </g>
      {parked && (
        <g transform={`translate(${home.x} ${home.y})`}>
          <g className={s.orbiting}>
            <g transform={`translate(${rest.x - home.x} ${rest.y - home.y}) rotate(${rest.heading})`} data-r={orbitRadius(home)}>
              <Craft artId={artId} />
            </g>
          </g>
        </g>
      )}
    </g>
  );
}
