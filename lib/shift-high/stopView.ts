/**
 * What the 7-stop preview shows, kept in its address so every state has a link of its own.
 * The map (/shift-high/map/seven) and the made-up board (/shift-high/map/seven/board) read the same
 * settings, so going to the board and back keeps the state. Nothing is saved anywhere.
 */

import type { Place } from "@/lib/content/shift-high/stops";

/** How far the made-up team's work for its current stop has come. */
export type Work = "empty" | "working" | "sent";

export const WORKS: readonly Work[] = ["empty", "working", "sent"];

/** base: about to win its partner. green: at the end. solo: past stop 3 without one. wait: its place is not checked yet. */
export type Team = "base" | "green" | "solo" | "wait";
const TEAMS: readonly Team[] = ["base", "green", "solo", "wait"];
const PLACE = "ห้องสมุดโรงเรียนสมมติ";
const SAMPLES: Record<Team, { station: number; place: Place | null; proven: readonly number[] }> = {
  base: { station: 3, place: { name: PLACE, checked: true }, proven: [1, 2] },
  green: { station: 7, place: { name: PLACE, checked: true }, proven: [1, 2, 3, 5, 6] },
  solo: { station: 4, place: null, proven: [1, 2] },
  wait: { station: 2, place: { name: PLACE, checked: false }, proven: [1] },
};

export type StopView = {
  /** The stop the made-up team is at. */
  station: number;
  /** The made-up team's partner used it without a reminder. */
  green: boolean;
  /** The place the made-up team works with. Null: none yet. */
  place: Place | null;
  /** The stops whose partner step has happened. */
  proven: readonly number[];
  /** Which made-up team, as the address names it. */
  team: Team;
  work: Work;
  /** The stop whose optional canvas is on the board. */
  canvas: number | null;
  /** The stop that is open: the map's sheet, or the board's area. */
  stop: number | null;
};

type Params = Record<string, string | string[] | undefined>;

const MAP = "/shift-high/map/seven";

function readStop(value: Params[string]): number | null {
  const stop = Number(value);
  return Number.isInteger(stop) && stop >= 1 && stop <= 7 ? stop : null;
}

export function readView(params: Params): StopView {
  const team = TEAMS.find((one) => one === params.team) ?? "base";
  const { station, place, proven } = SAMPLES[team];
  const green = team === "green";
  return {
    team,
    station,
    place,
    proven,
    green,
    work: WORKS.find((work) => work === params.work) ?? (team === "base" ? "working" : "empty"),
    canvas: readStop(params.canvas),
    stop: readStop(params.stop),
  };
}

function href(path: string, view: StopView): string {
  const query = new URLSearchParams();
  if (view.team !== "base") query.set("team", view.team);
  query.set("work", view.work);
  if (view.canvas) query.set("canvas", String(view.canvas));
  if (view.stop) query.set("stop", String(view.stop));
  return `${path}?${query}`;
}

export const mapHref = (view: StopView): string => href(MAP, view);

/** The team's board, at one stop's area. */
export const boardHref = (view: StopView, stop: number): string => href(`${MAP}/board`, { ...view, stop });

/** Stops behind the ship are sent, stops ahead are empty, and the ship's own stop is what the link says. */
export function workAt(view: StopView, stop: number): Work {
  if (stop < view.station) return "sent";
  return stop === view.station ? view.work : "empty";
}
