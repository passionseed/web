/**
 * The way a ship flies between planets, on the map's own flat page: the map draws it, and the flight looks at the same
 * page from behind and above (voyageFlight.ts). One clean sweep (Big, 28 Dec: "the rocket trajectory line is still bad"):
 * a string laid round one side of each planet and pulled straight, then rounded off. It keeps clear of every planet and
 * every name, and of itself. Measured in hundredths of the map's width.
 */
export type Point = { x: number; y: number };
export type Disc = Point & { radius: number };
/** A planet to go round: `room` from its middle to the way. */
export type Round = Disc & { room: number };
export type Box = { left: number; right: number; top: number; bottom: number };
/** A planet with its name, for a way that only passes by: one round shape, so the way bends round it in one curve. */
export type Blob = Point & { wide: number; high: number };
/** What the way keeps off, and the page it stays on. `discs` and `boxes`: the planets it goes to, and their names. */
export type Sky = { discs: readonly Disc[]; boxes: readonly Box[]; blobs: readonly Blob[]; width: number; height: number };

export type Route = {
  /** STEP apart, first to last. */
  points: Point[];
  /** Where it is nearest to each planet it goes round, in points. The last is its end. */
  passes: number[];
  /** Which hand each planet is on for the pilot. -1: left. */
  sides: number[];
};

export const STEP = 0.5;
/** Air between the way and the rest: the edge of a planet, and more for a large one; a name; the edge of the page. */
export const airOf = (radius: number) => 3.2 + radius * 0.13;
const OFF_BOX = 1.6;
const OFF_EDGE = 4.5;
/**
 * How a way goes, planet by planet, one letter each. L or R: round it, with it on that hand. I: past the near side of it,
 * the inside of the turn, in a wide bend (i: a closer one). The last planet: L or R stops half in front of it, l or r right beside it.
 * A digit before a letter: first by way of open sky (VIAS), which keeps two long pieces apart. A letter x, y or z in
 * front: which of a few places it starts from.
 */
export type Choice = string;
/** Open sky, each to be passed on either hand. */
const VIAS: readonly Point[] = [{ x: 58, y: 62 }, { x: 58, y: 88 }, { x: 52, y: 16 }, { x: 44, y: 64 }, { x: 50, y: 104 }];
const VIA = 9;
/** How wide it bends when it passes a planet on the inside of a turn. */
const BEND = { I: 14, i: 8 };
/** At the last planet it flies on as if to pass this close by, and stops this far off its middle, against its room. */
const pastOf = ({ radius, room }: Round) => Math.min(room * 0.92, Math.max(room * 0.62, radius * 1.28));
const SHORT = 0.96;
/** More of a circle than this is a loop, not a turn. */
const LOOP = 3.9;

const less = (a: Point, b: Point): Point => ({ x: a.x - b.x, y: a.y - b.y });
const long = ({ x, y }: Point) => Math.hypot(x, y);
const at = ({ x, y }: Point, angle: number, far: number): Point => ({ x: x + Math.cos(angle) * far, y: y + Math.sin(angle) * far });
const towards = (a: Point, b: Point) => Math.atan2(b.y - a.y, b.x - a.x);
const between = (a: Point, b: Point, k: number): Point => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k });
const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));
const TURN = Math.PI * 2;

/** The straight piece from one circle to the next, as the angle on each where it touches. A point is a circle without room. Null: they are too close. `side`: 1 goes round clockwise as one sees it, the planet on the right hand; -1 the other way. */
function tangent(a: Point & { room: number }, sideA: number, b: Point & { room: number }, sideB: number): [number, number] | null {
  const far = long(less(b, a));
  const reach = a.room * sideA - b.room * sideB;
  if (far <= Math.abs(reach)) return null;
  const heading = towards(a, b) + Math.asin(reach / far);
  return [heading - (Math.PI / 2) * sideA, heading - (Math.PI / 2) * sideB];
}

type Ring = Point & { room: number };
/** Something the string is laid round. 1: with it on the right hand. */
type Knot = { ring: Ring; side: number };

function knotsOf(from: Point, rounds: readonly Round[], choice: Choice): Knot[] {
  const knots: Knot[] = [];
  let i = 0;
  let before = from;
  for (const letter of choice.replace(/[xyz]/g, "")) {
    if (letter >= "0" && letter <= "9") {
      const via = VIAS[Number(letter) >> 1];
      knots.push({ ring: { ...via, room: VIA }, side: Number(letter) % 2 === 0 ? -1 : 1 });
      before = via;
      continue;
    }
    const round = rounds[i++];
    if (letter === "I" || letter === "i") {
      const bend = BEND[letter];
      const [back, on] = [towards(round, before), towards(round, rounds[i])];
      const turn = wrap(on - back);
      knots.push({ ring: { ...at(round, back + turn / 2, round.room + bend), room: bend }, side: turn > 0 ? -1 : 1 });
    } else {
      const side = letter.toUpperCase() === "L" ? -1 : 1;
      knots.push({ ring: { ...round, room: i === rounds.length && letter < "a" ? pastOf(round) : round.room }, side });
    }
    before = round;
  }
  return knots;
}

/** The pulled string. Null: it cannot be laid so. */
function string(from: Point, rounds: readonly Round[], choice: Choice): Point[] | null {
  const line: Point[] = [];
  let last: Knot & { angle: number } = { ring: { ...from, room: 0 }, side: 1, angle: 0 };
  for (const knot of knotsOf(from, rounds, choice)) {
    const touch = tangent(last.ring, last.side, knot.ring, knot.side);
    if (!touch) return null;
    if (last.ring.room > 0) {
      const angle = (((touch[0] - last.angle) * last.side) % TURN + TURN) % TURN;
      if (angle > LOOP) return null;
      const steps = Math.max(1, Math.ceil((angle * last.ring.room) / STEP));
      for (let k = 0; k <= steps; k++) line.push(at(last.ring, last.angle + (last.side * angle * k) / steps, last.ring.room));
    } else line.push(last.ring);
    last = { ...knot, angle: touch[1] };
  }
  const goal = at(last.ring, last.angle, last.ring.room);
  const end = choice[choice.length - 1];
  if (end >= "a") {
    // Right beside it, and a little on round it.
    for (let k = 0; k <= 4; k++) line.push(at(last.ring, last.angle + last.side * 0.04 * k, last.ring.room));
    return line;
  }
  const begin = line[line.length - 1];
  const [far, before] = [long(less(goal, begin)), Math.sqrt((rounds[rounds.length - 1].room * SHORT) ** 2 - last.ring.room ** 2)];
  if (far <= before) return null;
  line.push(between(begin, goal, 1 - before / far));
  return line;
}

/** The same line in points STEP apart. */
function evenly(line: readonly Point[]): Point[] {
  const points: Point[] = [line[0]];
  let left = STEP;
  for (let i = 1; i < line.length; i++) {
    let here = line[i - 1];
    let rest = long(less(line[i], here));
    while (rest >= left) {
      here = between(here, line[i], left / rest);
      points.push(here);
      rest -= left;
      left = STEP;
    }
    left -= rest;
  }
  return points;
}

/** How far a point is inside what it should keep off, and the way out. */
function pushOf(point: Point, { discs, boxes, blobs, width, height }: Sky): Point {
  const push = { x: 0, y: 0 };
  for (const disc of discs) {
    const away = less(point, disc);
    const deep = disc.radius + airOf(disc.radius) - long(away);
    if (deep > 0) {
      push.x += (away.x / (long(away) || 1)) * deep;
      push.y += (away.y / (long(away) || 1)) * deep;
    }
  }
  for (const blob of blobs) {
    const away = less(point, blob);
    const share = Math.hypot(away.x / blob.wide, away.y / blob.high) || 0.01;
    if (share < 1) {
      push.x += away.x * (1 / share - 1);
      push.y += away.y * (1 / share - 1);
    }
  }
  for (const box of boxes) {
    const ways = [
      { x: box.left - OFF_BOX - point.x, y: 0 },
      { x: box.right + OFF_BOX - point.x, y: 0 },
      { x: 0, y: box.top - OFF_BOX - point.y },
      { x: 0, y: box.bottom + OFF_BOX - point.y },
    ];
    if (ways[0].x < 0 && ways[1].x > 0 && ways[2].y < 0 && ways[3].y > 0) {
      const out = ways.reduce((best, way) => (long(way) < long(best) ? way : best));
      push.x += out.x;
      push.y += out.y;
    }
  }
  push.x += Math.max(0, OFF_EDGE - point.x) - Math.max(0, point.x - (width - OFF_EDGE));
  push.y += Math.max(0, OFF_EDGE - point.y) - Math.max(0, point.y - (height - OFF_EDGE));
  return push;
}

const ROUNDINGS = [26, 24, 22, 20, 18, 16, 16, 14, 14, 12, 12, 10, 10];
/** At the end only lightly, so nothing is pulled back over a planet. */
const LAST = [7, 5, 4];
/** Rounds the string off, a few times over ever shorter stretches, and pushes it off whatever is in its way. The ends stay. */
function roundOff(line: Point[], sky: Sky): Point[] {
  let points = line;
  for (const reach of [...ROUNDINGS, ...LAST]) {
    const pushed = points.map((point, i) => {
      if (i === 0 || i === points.length - 1) return point;
      const push = pushOf(point, sky);
      return { x: point.x + push.x, y: point.y + push.y };
    });
    points = soften(pushed, reach);
  }
  return evenly(soften(points, 5));
}
/** Every point becomes the middle of those around it, the nearest counting most. */
const soften = (points: readonly Point[], reach: number): Point[] =>
  points.map((point, i) => {
    const wide = Math.min(reach, i, points.length - 1 - i);
    let [x, y, all] = [point.x, point.y, 1];
    for (let k = 1; k <= wide; k++) {
      const share = (1 + Math.cos((k * Math.PI) / (wide + 1))) / 2;
      x += (points[i - k].x + points[i + k].x) * share;
      y += (points[i - k].y + points[i + k].y) * share;
      all += share * 2;
    }
    return { x: x / all, y: y / all };
  });

export const headingOf = (points: readonly Point[], i: number, reach = 2): number => towards(points[Math.max(0, i - reach)], points[Math.min(points.length - 1, i + reach)]);

/** What is wrong with a way: how much it turns, its sharpest turn, pieces that run beside or across each other, pieces in the way of something, and pieces off the page. */
export function faultsOf(points: readonly Point[], sky: Sky): { turned: number; sharp: number; near: number; blocked: number; off: number } {
  const GAP = 6;
  let [turned, sharp, near, blocked, off] = [0, 0, 0, 0, 0];
  for (let i = GAP; i < points.length - GAP; i += GAP) {
    const turn = Math.abs(wrap(headingOf(points, i + GAP / 2, GAP / 2) - headingOf(points, i - GAP / 2, GAP / 2)));
    turned += turn;
    sharp = Math.max(sharp, turn / (GAP * STEP));
  }
  for (let i = 0; i < points.length; i += 4) {
    const { x, y } = points[i];
    if (long(pushOf(points[i], sky)) > 0.9) blocked += 1;
    if (x < 2 || y < 2 || x > sky.width - 2 || y > sky.height - 2) off += 1;
    for (let k = i + 60; k < points.length; k += 4) {
      const gap = long(less(points[i], points[k]));
      if (gap < 9) near += gap < 3 ? 1.5 : 1;
    }
  }
  return { turned, sharp, near, blocked, off };
}
export const costOf = (points: readonly Point[], sky: Sky): number => {
  const { turned, sharp, near, blocked, off } = faultsOf(points, sky);
  // Never through a planet, whatever else is wrong.
  const struck = points.filter((point) => sky.discs.some((disc) => long(less(point, disc)) < disc.radius + 0.8) || sky.blobs.some((blob) => Math.hypot((point.x - blob.x) / blob.wide, (point.y - blob.y) / blob.high) < 0.6)).length;
  return struck * 50 + turned + points.length / 150 + Math.max(0, sharp - 0.1) * 16 + Math.max(0, sharp - 0.2) * 40 + near * 0.3 + blocked * 1.2 + off * 2;
};

const lineOf = (starts: readonly Point[], rounds: readonly Round[], choice: Choice): Point[] | null => string(starts["xyz".indexOf(choice[0])] ?? starts[0], rounds, choice);

/** The way that a choice makes. Null: it cannot be flown so. */
export function routeOf(starts: readonly Point[], rounds: readonly Round[], sky: Sky, choice: Choice): Route | null {
  const line = lineOf(starts, rounds, choice);
  if (!line) return null;
  // The very end cannot be rounded off, so it goes.
  const points = roundOff(evenly(line), sky).slice(0, -5);
  if (points.length < 30 * rounds.length) return null;
  return { points, passes: passesOf(points, rounds), sides: handed(points, rounds) };
}

/** Every choice there is. `vias`: also by way of open sky, once. Many: this is for the script that writes voyageChoices.ts. */
export function choicesFor(count: number, starts: number, vias: boolean): Choice[] {
  const plain = (left: number): Choice[] => (left === 1 ? ["L", "R", "l", "r"] : plain(left - 1).flatMap((rest) => ["L", "R", "I", "i"].map((letter) => letter + rest)));
  const all = plain(count);
  const wide = vias ? all.flatMap((choice) => [...choice].flatMap((_, i) => VIAS.flatMap((_via, k) => [`${choice.slice(0, i)}${k * 2}${choice.slice(i)}`, `${choice.slice(0, i)}${k * 2 + 1}${choice.slice(i)}`]))) : all;
  return starts === 1 ? wide : wide.flatMap((choice) => [..."xyz"].slice(0, starts).map((start) => start + choice));
}
/** A planet on the left hand is a little better: then stops look alike. */
const LEFT = 0.5;
const LIKELY = 48;
export function bestOf(starts: readonly Point[], rounds: readonly Round[], sky: Sky, choices: readonly Choice[]): { choice: Choice; cost: number } {
  // Rounding off takes the time, so only the likeliest go through it.
  const likely = choices.flatMap((choice) => {
    const line = lineOf(starts, rounds, choice);
    if (!line) return [];
    const points = evenly(line);
    const { turned, near, blocked, off } = faultsOf(points, sky);
    return [{ choice, rough: turned + points.length / 150 + near * 0.2 + blocked * 0.4 + off * 2 }];
  });
  let best = { choice: "", cost: Infinity };
  for (const { choice } of likely.sort((a, b) => a.rough - b.rough).slice(0, LIKELY)) {
    const route = routeOf(starts, rounds, sky, choice);
    if (!route) continue;
    // Past a planet from far off is not past it.
    const missed = route.passes.reduce((sum, pass, i) => sum + Math.max(0, long(less(route.points[pass], rounds[i])) - rounds[i].room * 1.2), 0);
    const cost = costOf(route.points, sky) + missed * 0.5 + route.sides.filter((side) => side === 1).length * LEFT + (/\d/.test(choice) ? 1 : 0);
    if (cost < best.cost) best = { choice, cost };
  }
  return best;
}

/** Points at least from one planet to the next. */
const APART = 12;
/** Where a way is nearest to each of its planets, one after the other. */
function passesOf(points: readonly Point[], rounds: readonly Round[]): number[] {
  const last = points.length - 1;
  /** For every point: the least it takes to have been past all planets so far by then, and where the latest was. */
  let least: { cost: number; passes: number[] }[] = points.map(() => ({ cost: 0, passes: [] }));
  for (const round of rounds.slice(0, -1)) {
    let best: { cost: number; passes: number[] } = { cost: Infinity, passes: [] };
    least = points.map((point, i) => {
      const before = least[Math.max(0, i - (best.passes.length > 1 || least[0].passes.length > 0 ? APART : 0))];
      const cost = before.cost + long(less(point, round)) - round.radius;
      if (cost < best.cost && i <= last - APART) best = { cost, passes: [...before.passes, i] };
      return best;
    });
  }
  return [...least[last].passes, last];
}
const handed = (points: readonly Point[], rounds: readonly Round[]): number[] =>
  passesOf(points, rounds).map((pass, i) => (wrap(towards(points[pass], rounds[i]) - headingOf(points, pass)) < 0 ? -1 : 1));
