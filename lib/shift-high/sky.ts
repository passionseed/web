/**
 * Geometry for the SHIFT High sky: the project map (planets, stations, route)
 * and the skill stars that orbit the stations that train them.
 *
 * Pure and deterministic. The force layout uses only + - * / and Math.sqrt,
 * which every JavaScript engine computes identically, and everything that
 * touches Math.sin or Math.cos is rounded to 2 decimals. So the server and the
 * browser always agree on where a star sits, and a star never moves between
 * visits: students learn where their skills are.
 */

export type SkyPlanet = { n: 1 | 2 | 3 | 4; name: string; cx: number; cy: number; r: number; fill: string };

/** Four planets in a row. Each planet's stations sit across its face. */
export const PLANETS: readonly SkyPlanet[] = [
  { n: 1, name: "ปัญหา", cx: 230, cy: 330, r: 150, fill: "#ffc33e" },
  { n: 2, name: "ทางแก้", cx: 600, cy: 270, r: 125, fill: "#ff8f1a" },
  { n: 3, name: "ตลาด", cx: 950, cy: 330, r: 125, fill: "#c0397a" },
  { n: 4, name: "บริษัท", cx: 1300, cy: 270, r: 150, fill: "#8a2a55" },
];

/** The world the sky is drawn in: x, y, width, height. */
export const SKY_BOX = { x: 0, y: -70, w: 1500, h: 740 } as const;
export const ROUTE_START = { x: 40, y: 430 } as const;
/** Radius of a skill star, ring included. */
export const STAR_R = 21;
/** Radius of the area that takes a tap on a star or a station: wider than what is drawn, for thumbs. */
export const HIT_R = 30;

export type SkyPoint = { x: number; y: number };
export type SkyStation = SkyPoint & { n: number; planet: number };
export type SkyStar = SkyPoint & { id: string; stations: number[] };
export type SkyLink = { skill: string; station: number };
export type SkyRequire = { from: string; to: string };
export type Sky = {
  stations: SkyStation[];
  stars: SkyStar[];
  /** One per skill and station that trains it. */
  links: SkyLink[];
  /** "from" should come before "to". */
  requires: SkyRequire[];
  route: string;
};

type StationInput = { n: number; planet: number };
type SkillInput = { id: string; stations: number[]; requires?: string[] };

const round2 = (v: number) => Math.round(v * 100) / 100;

/** How far a station bends off its planet's centre line: one sine wave across the planet. */
function wave(index: number, count: number): number {
  if (count <= 1) return 0;
  return Math.sin(((index / (count - 1)) * 2) * Math.PI);
}

export function stationPoints(stations: StationInput[]): SkyStation[] {
  const points: SkyStation[] = [];
  for (const planet of PLANETS) {
    const here = stations.filter((st) => st.planet === planet.n);
    here.forEach((station, i) => {
      const f = here.length === 1 ? 0 : (i / (here.length - 1)) * 2 - 1;
      const bend = wave(i, here.length) * 24 * (planet.n % 2 ? 1 : -1);
      points.push({ x: round2(planet.cx + f * planet.r * 0.6), y: round2(planet.cy + bend), n: station.n, planet: planet.n });
    });
  }
  return points;
}

type Curve = [SkyPoint, SkyPoint, SkyPoint, SkyPoint];

function routeCurves(points: SkyPoint[]): Curve[] {
  const curves: Curve[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] ?? points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] ?? p2;
    curves.push([
      p1,
      { x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6 },
      { x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6 },
      p2,
    ]);
  }
  return curves;
}

/** One smooth dotted route through every point, as an SVG path. */
export function routePath(points: SkyPoint[]): string {
  if (points.length === 0) return "";
  let d = `M ${points[0].x} ${points[0].y}`;
  for (const [, c1, c2, end] of routeCurves(points)) {
    d += ` C ${round2(c1.x)} ${round2(c1.y)}, ${round2(c2.x)} ${round2(c2.y)}, ${end.x} ${end.y}`;
  }
  return d;
}

function curvePoint([a, b, c, d]: Curve, t: number): SkyPoint {
  const u = 1 - t;
  const w0 = u * u * u;
  const w1 = 3 * u * u * t;
  const w2 = 3 * u * t * t;
  const w3 = t * t * t;
  return { x: w0 * a.x + w1 * b.x + w2 * c.x + w3 * d.x, y: w0 * a.y + w1 * b.y + w2 * c.y + w3 * d.y };
}

/** Level ring: one arc per level, starting at 12 o'clock, as SVG paths around (0, 0). */
export function ringArcs(levels: number, r: number): string[] {
  const gap = levels > 1 ? 16 : 0.01;
  const arcs: string[] = [];
  for (let i = 0; i < levels; i++) {
    const a0 = ((-90 + (i * 360) / levels + gap / 2) * Math.PI) / 180;
    const a1 = ((-90 + ((i + 1) * 360) / levels - gap / 2) * Math.PI) / 180;
    const large = 360 / levels - gap > 180 ? 1 : 0;
    arcs.push(
      `M${round2(r * Math.cos(a0))} ${round2(r * Math.sin(a0))}A${r} ${r} 0 ${large} 1 ${round2(r * Math.cos(a1))} ${round2(r * Math.sin(a1))}`,
    );
  }
  return arcs;
}

// ---- force layout

type Body = { id: string; x: number; y: number; vx: number; vy: number; anchors: SkyPoint[] };
type Blocker = { x: number; y: number; r: number };

/** Eight directions, so each star's first guess is spread out without Math.cos. */
const SPREAD: readonly [number, number][] = [
  [1, 0], [-0.7, 0.7], [0, -1], [0.7, 0.7], [-1, 0], [0.7, -0.7], [0, 1], [-0.7, -0.7],
];

const SPRING = 112;
const MIN_GAP = 2 * STAR_R + 22;

function blockers(stations: SkyStation[]): Blocker[] {
  const list: Blocker[] = [];
  for (const st of stations) {
    list.push({ x: st.x, y: st.y, r: 34 });
    // Room above each station for the ship.
    list.push({ x: st.x, y: st.y - 70, r: 20 });
  }
  for (const p of PLANETS) {
    list.push({ x: p.cx, y: p.cy, r: p.r + 2 });
    for (const dx of [-120, -60, 0, 60, 120]) list.push({ x: p.cx + dx, y: p.cy - p.r - 34, r: 36 });
  }
  for (const curve of routeCurves([ROUTE_START, ...stations])) {
    for (let k = 0; k < 6; k++) {
      const q = curvePoint(curve, k / 6);
      list.push({ x: q.x, y: q.y, r: 12 });
    }
  }
  return list;
}

/** One step of the layout: springs to the stations, stars push apart, blockers push out. */
function step(bodies: Body[], blocks: Blocker[], alpha: number) {
  for (const n of bodies) {
    for (const p of n.anchors) {
      const dx = p.x - n.x;
      const dy = p.y - n.y;
      const d = Math.sqrt(dx * dx + dy * dy) || 1;
      const f = ((d - SPRING) / d) * 0.05 * alpha;
      n.vx += dx * f;
      n.vy += dy * f;
    }
  }
  for (let i = 0; i < bodies.length; i++) {
    for (let j = i + 1; j < bodies.length; j++) {
      const a = bodies[i];
      const b = bodies[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.sqrt(dx * dx + dy * dy) || 0.01;
      if (d >= 150) continue;
      let f = (alpha * 320) / (d * d);
      if (d < MIN_GAP) f += ((MIN_GAP - d) / d) * 0.5;
      a.vx -= dx * f;
      a.vy -= dy * f;
      b.vx += dx * f;
      b.vy += dy * f;
    }
  }
  for (const n of bodies) {
    for (const b of blocks) {
      const dx = n.x - b.x;
      const dy = n.y - b.y;
      const min = b.r + STAR_R + 8;
      if (dx > min || dx < -min || dy > min || dy < -min) continue;
      const d = Math.sqrt(dx * dx + dy * dy) || 0.01;
      if (d < min) {
        const f = ((min - d) / d) * 0.6;
        n.vx += dx * f;
        n.vy += dy * f;
      }
    }
  }
  const minX = SKY_BOX.x + 34;
  const maxX = SKY_BOX.x + SKY_BOX.w - 34;
  const minY = SKY_BOX.y + 34;
  const maxY = SKY_BOX.y + SKY_BOX.h - 46;
  for (const n of bodies) {
    n.vx *= 0.55;
    n.vy *= 0.55;
    n.x = Math.min(maxX, Math.max(minX, n.x + n.vx));
    n.y = Math.min(maxY, Math.max(minY, n.y + n.vy));
  }
}

function toBodies(skills: SkillInput[], stations: SkyStation[]): Body[] {
  const byN = new Map(stations.map((st) => [st.n, st]));
  return skills.map((skill, i) => {
    const trained = skill.stations.map((n) => byN.get(n)).filter((p): p is SkyStation => Boolean(p));
    // A skill trained on several planets orbits the first one, so it stays where a team meets it first.
    const anchors = trained.length ? trained.filter((p) => p.planet === trained[0].planet) : [];
    const count = anchors.length || 1;
    const ax = anchors.reduce((sum, p) => sum + p.x, 0) / count || SKY_BOX.w / 2;
    const ay = anchors.reduce((sum, p) => sum + p.y, 0) / count || 300;
    const [sx] = SPREAD[i % SPREAD.length];
    const side = i % 2 ? 1 : -1;
    // The "+ i" keeps two skills of the same station from starting on the same spot.
    return { id: skill.id, x: ax + sx * (60 + i), y: ay + side * (190 + (i % 3) * 30 + i), vx: 0, vy: 0, anchors };
  });
}

/** Lays out the whole sky. Same input, same output, on any engine. */
export function layoutSky(skills: SkillInput[], stationList: StationInput[]): Sky {
  const stations = stationPoints(stationList);
  const blocks = blockers(stations);
  const bodies = toBodies(skills, stations);
  for (let i = 0; i < 700; i++) step(bodies, blocks, Math.max(0.05, 1 - i / 600));

  const known = new Set(skills.map((s) => s.id));
  return {
    stations,
    stars: bodies.map((b, i) => ({ id: b.id, x: round2(b.x), y: round2(b.y), stations: skills[i].stations })),
    links: skills.flatMap((s) => s.stations.map((station) => ({ skill: s.id, station }))),
    requires: skills.flatMap((s) => (s.requires ?? []).filter((r) => known.has(r)).map((from) => ({ from, to: s.id }))),
    route: routePath([ROUTE_START, ...stations]),
  };
}

// ---- one planet per screen (phones)

/** The box a phone shows one planet in, in its own units. Taller than wide, like the screen. */
export const PLANET_FRAME = { w: 460, h: 520 } as const;

export type PlanetFrame = { n: number; k: number; tx: number; ty: number };

/** The planet a skill star orbits: the planet of the first station that trains it. */
export function starPlanet(star: Pick<SkyStar, "stations">, stations: SkyStation[]): number | undefined {
  return stations.find((st) => st.n === star.stations[0])?.planet;
}

/**
 * How to place the sky so one planet, its name and its own stars fill PLANET_FRAME:
 * draw the sky at `scale(k)` after `translate(tx, ty)`.
 */
export function planetFrames(sky: Pick<Sky, "stations" | "stars">): PlanetFrame[] {
  return PLANETS.map((planet) => {
    const stars = sky.stars.filter((star) => starPlanet(star, sky.stations) === planet.n);
    const pad = STAR_R + 12;
    const minX = Math.min(planet.cx - planet.r - 14, ...stars.map((p) => p.x - pad));
    const maxX = Math.max(planet.cx + planet.r + 14, ...stars.map((p) => p.x + pad));
    // Above: room for the planet's name. Below: room for a star's name.
    const minY = Math.min(planet.cy - planet.r - 62, ...stars.map((p) => p.y - pad));
    const maxY = Math.max(planet.cy + planet.r + 14, ...stars.map((p) => p.y + pad + 16));
    const k = round2(Math.min(PLANET_FRAME.w / (maxX - minX), PLANET_FRAME.h / (maxY - minY), 1.1));
    return {
      n: planet.n,
      k,
      tx: round2(PLANET_FRAME.w / 2 - (k * (minX + maxX)) / 2),
      ty: round2(PLANET_FRAME.h / 2 - (k * (minY + maxY)) / 2),
    };
  });
}
