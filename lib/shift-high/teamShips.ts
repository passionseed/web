/**
 * Every team's ship on the shared map (Big, 21 Dec): its name, its station and its rocket's colours.
 * Students are minors, so this is all that leaves the server about another team: never its board,
 * answers, mentor notes, members or black hole. No database, no React.
 */

import { seedFromId } from "./rocket";

/** What the map knows about another team. Nothing else is sent to the browser. */
export type TeamShip = { id: string; name: string; station: number; shipSeed: number };

/** A row as read from shift_high_teams. Extra columns are allowed in, and dropped. */
export type TeamShipRow = { id: string; name: string | null; station: number | null; ship_seed?: number | null };

const FIRST_STATION = 1;
const LAST_STATION = 12;

/**
 * The public list for the map: every team but the viewer's own (its docked ship is drawn on its
 * own), each reduced to id, name, station and rocket seed, in station order then by name.
 */
export function publicTeamShips(rows: readonly TeamShipRow[], ownTeamId: string | null): TeamShip[] {
  const ships: TeamShip[] = [];
  for (const row of rows) {
    if (!row || row.id === ownTeamId) continue;
    const station = Number(row.station);
    if (!Number.isInteger(station) || station < FIRST_STATION || station > LAST_STATION) continue;
    const name = (row.name ?? "").trim();
    if (!name) continue;
    ships.push({ id: row.id, name, station, shipSeed: row.ship_seed ?? seedFromId(row.id) });
  }
  return ships.sort((a, b) => a.station - b.station || a.name.localeCompare(b.name, "th", { numeric: true }) || a.id.localeCompare(b.id));
}

// ---- where they sit: small tags in rows above the station's name, right of the planet

/** One tag: a mini ship and the team's name. */
export const CHIP_W = 108;
export const CHIP_H = 18;
const GAP_X = 6;
const GAP_Y = 4;
/** Left edge of the tags: clear of the planet, its rings and the own team's docked tag (which ends by x 152). */
export const CHIPS_LEFT = 156;
/** Space between the lowest row and the top of the station's name. */
const ABOVE_NAME = 14;
/** Rows at one station; with more teams than fit, the last tag is "+N". */
export const MAX_ROWS = 3;
export const MAX_COLS = 2;

export type ShipSpot =
  | { kind: "ship"; ship: TeamShip; x: number; y: number }
  | { kind: "more"; count: number; x: number; y: number };

/**
 * The tags for one station, as boxes CHIP_W by CHIP_H at (x, y) top-left. They fill rows above
 * the station's name (label.y is its baseline), two to a row, at most three rows; `right` is the
 * furthest right a tag may reach (less where the own team's black hole sits). When there are more
 * teams than places, the last place says how many more.
 */
export function layoutStationShips(
  label: { y: number },
  ships: readonly TeamShip[],
  { right, maxRows = MAX_ROWS }: { right: number; maxRows?: number },
): ShipSpot[] {
  if (ships.length === 0) return [];
  const cols = Math.max(1, Math.min(MAX_COLS, Math.floor((right - CHIPS_LEFT + GAP_X) / (CHIP_W + GAP_X))));
  const places = cols * maxRows;
  const shown = ships.length <= places ? ships.length : places - 1;
  const total = ships.length <= places ? shown : places;
  const rows = Math.ceil(total / cols);
  const bottomTop = label.y - 13 - ABOVE_NAME - CHIP_H;
  const at = (i: number) => {
    const row = Math.floor(i / cols);
    return { x: CHIPS_LEFT + (i % cols) * (CHIP_W + GAP_X), y: bottomTop - (rows - 1 - row) * (CHIP_H + GAP_Y) };
  };
  const spots: ShipSpot[] = ships.slice(0, shown).map((ship, i) => ({ kind: "ship", ship, ...at(i) }));
  if (shown < ships.length) spots.push({ kind: "more", count: ships.length - shown, ...at(shown) });
  return spots;
}

/** The longest name a tag shows, in letters that take width, before it is cut with "…". */
export const TAG_MAX = 11;
