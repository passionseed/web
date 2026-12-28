/**
 * Where each planet's name stands on the map: under it, as a rule, and on another side when the way, the ship or a stop
 * would be on the name. Pure numbers, in hundredths of the map's width like voyageMap.ts; StarMap draws them.
 */
import { MAP_HEIGHT, MAP_HOLE, MAP_PLANETS, type MapPlanet, type Way } from "./voyageMap";
import type { Box, Point } from "./voyageRoute";

/** A point beside the planet, from the planet's middle, and which part of the name is there: 0 its left or top edge, 1 its right or bottom one. */
export type NameSpot = Point & { across: number; down: number };

/** How wide each name is in bold, 1 to 7, and how high all are, in pixels (map.module.css). */
const WIDTHS = [81, 83, 71, 74, 67, 79, 53];
const HIGH = 21;
/** The map's width in pixels at its narrowest, on most phones, and at its widest. */
const MAPS = [330, 390, 520];
/** From globe to name: next to it, or outside a way that goes round it. */
const GAPS = [1.4, 4, 6.7, 9];
/** Half the ship, along its way, in pixels. */
const SHIP = 20;
/** Saturn's ring reaches past its globe. */
const wideOf = ({ n, radius }: MapPlanet) => (n === 6 ? radius * 2.1 : radius);

/** Under and over the globe, beside it, then to one side, then with a corner towards it. */
function spotsOf(planet: MapPlanet, gap: number): NameSpot[] {
  const [beside, over] = [wideOf(planet) + gap, planet.radius + gap];
  const corner = over * 0.75;
  return [
    { x: 0, y: over, across: 0.5, down: 0 },
    { x: 0, y: -over, across: 0.5, down: 1 },
    { x: beside, y: 0, across: 0, down: 0.5 },
    { x: -beside, y: 0, across: 1, down: 0.5 },
    ...[1, -1].flatMap((down) => [0.15, 0.85].map((across) => ({ x: 0, y: down * over, across, down: down === 1 ? 0 : 1 }))),
    ...[1, -1].flatMap((down) => [1, -1].map((side) => ({ x: side * corner, y: down * corner, across: side === 1 ? 0 : 1, down: down === 1 ? 0 : 1 }))),
  ];
}
const usual = (planet: MapPlanet): NameSpot => (planet.side === "right" ? spotsOf(planet, 6.7)[2] : spotsOf(planet, 1.4)[0]);

/** The room a name takes on a map this many pixels wide. */
export function nameAt(planet: MapPlanet, spot: NameSpot, map: number): Box {
  const [wide, high] = [(WIDTHS[planet.n - 1] * 100) / map, (HIGH * 100) / map];
  const [left, top] = [planet.x + spot.x - wide * spot.across, planet.y + spot.y - high * spot.down];
  return { left, right: left + wide, top, bottom: top + high };
}

const away = ({ left, right, top, bottom }: Box, { x, y }: Point) => Math.hypot(Math.max(left - x, 0, x - right), Math.max(top - y, 0, y - bottom));
const meet = (a: Box, b: Box) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

/** For planets 1 to 7. */
export function nameSpots({ places, route, ship }: Way): NameSpot[] {
  const line = route.points.slice(places[0].along).filter((_, i) => i % 2 === 0);
  const turn = (ship.turn * Math.PI) / 180;
  const globes = [...MAP_PLANETS.map((planet) => ({ ...planet, radius: planet.radius + 0.6 })), ...(places.some(({ at }) => at === "hole") ? [{ ...MAP_HOLE, n: 0 }] : [])];
  const spots = MAP_PLANETS.map(usual);

  /** How much is wrong with a name there. 0: nothing. */
  const wrong = (planet: MapPlanet, spot: NameSpot): number =>
    MAPS.reduce((sum, map) => {
      const box = nameAt(planet, spot, map);
      const nose = (share: number): Point => ({ x: ship.x + (Math.cos(turn) * SHIP * share * 100) / map, y: ship.y + (Math.sin(turn) * SHIP * share * 100) / map });
      const covered = globes.filter((globe) => globe.n !== planet.n && away(box, globe) < globe.radius).length + MAP_PLANETS.filter((other, i) => other.n !== planet.n && meet(box, nameAt(other, spots[i], map))).length;
      const outside = box.left < 1 || box.right > 99 || box.top < 0 || box.bottom > MAP_HEIGHT - 1;
      const touched = [-1, -0.5, 0, 0.5, 1].filter((share) => away(box, nose(share)) < 2).length + places.filter((place) => away(box, place) < 2).length;
      return sum + (covered + (outside ? 1 : 0)) * 1000 + touched * 20 + line.filter((point) => away(box, point) < 1.2).length;
    }, 0);

  // Twice: a name that moved may make room for another.
  for (let round = 0; round < 2; round++) {
    MAP_PLANETS.forEach((planet, i) => {
      let least = wrong(planet, spots[i]);
      for (const gap of GAPS) {
        for (const spot of spotsOf(planet, gap)) {
          const cost = least > 0 ? wrong(planet, spot) : 0;
          if (cost < least) [least, spots[i]] = [cost, spot];
        }
      }
    });
  }
  return spots;
}
