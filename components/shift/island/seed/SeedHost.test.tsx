import { act, render, screen } from "@testing-library/react";

import { SEED_PORTRAIT_SIZE, SEED_TICK_MS, seedPortraitName } from "@/lib/shift-island/seed-art";

import { SeedHost } from "./SeedHost";

let reduced = false;
jest.mock("../useReducedMotion", () => ({ useReducedMotion: () => reduced }));

/** The portrait's SVG and its drawn rects (one per horizontal run of a colour). */
function portrait(container: HTMLElement) {
  const svg = container.querySelector("svg");
  if (!svg) throw new Error("no portrait");
  return { svg, rects: () => svg.querySelectorAll("rect").length, paint: () => svg.innerHTML };
}

beforeEach(() => {
  reduced = false;
  jest.useFakeTimers();
});

afterEach(() => {
  jest.useRealTimers();
});

it("draws the portrait at a whole multiple of its pixels, hidden from screen readers", () => {
  const { container } = render(<SeedHost size={100} />);
  const { svg, rects } = portrait(container);
  expect(svg.getAttribute("width")).toBe(String(3 * SEED_PORTRAIT_SIZE));
  expect(svg.getAttribute("viewBox")).toBe(`0 0 ${SEED_PORTRAIT_SIZE} ${SEED_PORTRAIT_SIZE}`);
  expect(svg.getAttribute("shape-rendering")).toBe("crispEdges");
  expect(svg.getAttribute("aria-hidden")).toBe("true");
  expect(rects()).toBeGreaterThan(100);
});

it("never draws under 1x", () => {
  const { container } = render(<SeedHost size={8} />);
  expect(portrait(container).svg.getAttribute("width")).toBe(String(SEED_PORTRAIT_SIZE));
});

it("says its line in a bubble, and shows no bubble without one", () => {
  const { rerender, container } = render(<SeedHost mood="happy">มาแล้ว</SeedHost>);
  expect(screen.getByText("มาแล้ว").tagName).toBe("P");
  rerender(<SeedHost mood="happy" />);
  expect(container.querySelector("p")).toBeNull();
});

it("flickers on the island's tick", () => {
  const { container } = render(<SeedHost />);
  const { paint } = portrait(container);
  const first = paint();
  const ticks = [...Array(12).keys()].findIndex((t) => seedPortraitName("idle", t + 1) !== seedPortraitName("idle", 0)) + 1;
  act(() => {
    jest.advanceTimersByTime(ticks * SEED_TICK_MS);
  });
  expect(paint()).not.toBe(first);
});

it("holds its still frame under reduced motion", () => {
  reduced = true;
  const { container } = render(<SeedHost />);
  const { paint } = portrait(container);
  const first = paint();
  act(() => {
    jest.advanceTimersByTime(40 * SEED_TICK_MS);
  });
  expect(paint()).toBe(first);
});

it("shows each mood's own face", () => {
  const { container, rerender } = render(<SeedHost mood="idle" />);
  const idle = portrait(container).paint();
  rerender(<SeedHost mood="happy" />);
  expect(portrait(container).paint()).not.toBe(idle);
});
