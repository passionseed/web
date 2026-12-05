import { act, render, screen } from "@testing-library/react";

import { HOST_GRID, HOST_GRIDS, HOST_IDLE_LOOP, HOST_PALETTE, SEED_MOUTH_FLAP_MS, SEED_TALK_MS } from "@/lib/shift-island/seed-art";

import { SeedHost } from "./SeedHost";

let reduced = false;
jest.mock("../useReducedMotion", () => ({ useReducedMotion: () => reduced }));

/** The host's frame name and its portrait SVG. */
function host(container: HTMLElement) {
  const root = container.firstElementChild as HTMLElement;
  const svg = root.querySelector("svg");
  if (!svg) throw new Error("no portrait");
  return { svg, frame: () => root.dataset.frame };
}

/** The rects a grid draws: one per horizontal run of a palette colour. */
function runsOf(grid: readonly string[]): string[] {
  const runs: string[] = [];
  grid.forEach((row, y) => {
    for (let x = 0; x < row.length; ) {
      const ch = row[x];
      let end = x + 1;
      while (end < row.length && row[end] === ch) end++;
      if (HOST_PALETTE[ch]) runs.push(`${x},${y},${end - x},${HOST_PALETTE[ch]}`);
      x = end;
    }
  });
  return runs;
}

function drawn(svg: SVGSVGElement): string[] {
  return [...svg.querySelectorAll("rect")].map((r) => `${r.getAttribute("x")},${r.getAttribute("y")},${r.getAttribute("width")},${r.getAttribute("fill")}`);
}

function advance(ms: number) {
  act(() => {
    jest.advanceTimersByTime(ms);
  });
}

beforeEach(() => {
  reduced = false;
  jest.useFakeTimers();
});

afterEach(() => {
  jest.useRealTimers();
});

it("draws P'Seed's own grid, pixel for pixel, at a whole multiple of its 32 pixels, hidden from screen readers", () => {
  const { container } = render(<SeedHost size={100} />);
  const { svg, frame } = host(container);
  expect(frame()).toBe("idle");
  expect(svg.getAttribute("width")).toBe(String(3 * HOST_GRID.w));
  expect(svg.getAttribute("viewBox")).toBe(`0 0 ${HOST_GRID.w} ${HOST_GRID.h}`);
  expect(svg.getAttribute("shape-rendering")).toBe("crispEdges");
  expect(svg.getAttribute("aria-hidden")).toBe("true");
  expect(drawn(svg)).toEqual(runsOf(HOST_GRIDS.idle));
});

it("never draws under 1x", () => {
  const { container } = render(<SeedHost size={8} />);
  expect(host(container).svg.getAttribute("width")).toBe(String(HOST_GRID.w));
});

it("says its line in a bubble, and shows no bubble without one", () => {
  const { rerender, container } = render(<SeedHost mood="happy">มาแล้ว</SeedHost>);
  expect(screen.getByText("มาแล้ว").tagName).toBe("P");
  rerender(<SeedHost mood="happy" />);
  expect(container.querySelector("p")).toBeNull();
});

it("plays Radar's idle loop when quiet: the flame flicks, then a blink", () => {
  const { container } = render(<SeedHost />);
  const { frame } = host(container);
  const seen = new Set<string | undefined>([frame()]);
  for (const step of HOST_IDLE_LOOP) {
    advance(step.ms);
    seen.add(frame());
  }
  expect(seen).toEqual(new Set(["idle", "flick", "blink"]));
  expect(drawn(host(container).svg)).toEqual(runsOf(HOST_GRIDS[frame() as keyof typeof HOST_GRIDS]));
});

it("flaps its mouth while a line is new, then goes quiet; a new line talks again", () => {
  const { container, rerender } = render(<SeedHost>สวัสดี</SeedHost>);
  const { frame } = host(container);
  expect(frame()).toBe("idle");
  advance(SEED_MOUTH_FLAP_MS);
  expect(frame()).toBe("talk");
  advance(SEED_MOUTH_FLAP_MS);
  expect(frame()).toBe("idle");
  advance(SEED_TALK_MS);
  const quiet = new Set<string | undefined>();
  for (let t = 0; t < 8; t++) {
    advance(SEED_MOUTH_FLAP_MS);
    quiet.add(frame());
  }
  expect(quiet.has("talk")).toBe(false);
  rerender(<SeedHost>ไปกัน</SeedHost>);
  advance(SEED_MOUTH_FLAP_MS);
  expect(frame()).toBe("talk");
});

it("holds the cheer when happy and the wink when thinking, without flapping", () => {
  const { container, rerender } = render(<SeedHost mood="happy">มาแล้ว</SeedHost>);
  expect(host(container).frame()).toBe("cheer");
  advance(SEED_MOUTH_FLAP_MS * 3);
  expect(host(container).frame()).toBe("cheer");
  rerender(<SeedHost mood="thinking">อืม</SeedHost>);
  advance(SEED_MOUTH_FLAP_MS * 3);
  expect(host(container).frame()).toBe("wink");
  expect(drawn(host(container).svg)).toEqual(runsOf(HOST_GRIDS.wink));
});

it("holds one still frame under reduced motion, even with a new line", () => {
  reduced = true;
  const { container } = render(<SeedHost>สวัสดี</SeedHost>);
  const { svg, frame } = host(container);
  const first = svg.innerHTML;
  advance(10_000);
  expect(frame()).toBe("idle");
  expect(host(container).svg.innerHTML).toBe(first);
});
