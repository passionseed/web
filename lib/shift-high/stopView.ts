/**
 * What the 7-stop preview shows, kept in its address so every state has a link of its own.
 * The map (/shift-high/map/seven) and the made-up board (/shift-high/map/seven/board) read the same
 * settings, so going to the board and back keeps the state. Nothing is saved anywhere.
 */

/** How far the made-up team's work for its current stop has come. */
export type Work = "empty" | "working" | "sent";

export const WORKS: readonly Work[] = ["empty", "working", "sent"];

export type StopView = {
  /** The stop the made-up team is at. */
  station: number;
  /** Someone came back to the made-up team's product by themselves. */
  green: boolean;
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
  const green = params.team === "green";
  return {
    station: green ? 7 : 3,
    green,
    work: WORKS.find((work) => work === params.work) ?? (green ? "empty" : "working"),
    canvas: readStop(params.canvas),
    stop: readStop(params.stop),
  };
}

function href(path: string, view: StopView): string {
  const query = new URLSearchParams();
  if (view.green) query.set("team", "green");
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
