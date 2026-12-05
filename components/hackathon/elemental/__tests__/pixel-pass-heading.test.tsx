import { act, render } from "@testing-library/react";

import { PASS_COVER, PASS_FRAMES, PixelPassHeading, PixelPassIcons, passLayers } from "../PixelPassHeading";

type ROCallback = (entries: { contentRect: { width: number; height: number } }[]) => void;
type IOCallback = (entries: { isIntersecting: boolean }[]) => void;

let resizeCallbacks: ROCallback[] = [];
let intersectCallbacks: { cb: IOCallback; threshold: unknown }[] = [];
let reduced = false;

afterEach(() => jest.restoreAllMocks());

beforeEach(() => {
  resizeCallbacks = [];
  intersectCallbacks = [];
  reduced = false;
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    value: (query: string) => ({ matches: reduced && query.includes("reduce"), media: query, addEventListener() {}, removeEventListener() {} }),
  });
  Object.defineProperty(globalThis, "ResizeObserver", {
    configurable: true,
    value: class {
      constructor(cb: ROCallback) {
        resizeCallbacks.push(cb);
      }
      observe() {}
      disconnect() {}
    },
  });
  Object.defineProperty(globalThis, "IntersectionObserver", {
    configurable: true,
    value: class {
      constructor(cb: IOCallback, opts: { threshold: unknown }) {
        intersectCallbacks.push({ cb, threshold: opts.threshold });
      }
      observe() {}
      disconnect() {}
    },
  });
});

function heading() {
  return render(
    <h2 style={{ fontSize: "40px" }}>
      <PixelPassHeading id="steps" palette="fire">
        ทำอะไรบ้าง
      </PixelPassHeading>
    </h2>,
  );
}

describe("PixelPassHeading", () => {
  it("renders only the real text until it has measured and come into view", () => {
    const { container } = heading();
    expect(container.querySelector("h2")?.textContent).toBe("ทำอะไรบ้าง");
    expect(container.querySelector("svg")).toBeNull();
  });

  it("draws a hidden pixel layer over the text once 40% in view, and never changes the text", () => {
    const real = window.getComputedStyle;
    jest.spyOn(window, "getComputedStyle").mockImplementation((el) => Object.assign(real(el), { fontSize: "40px" }));
    const { container } = heading();
    act(() => resizeCallbacks[0]([{ contentRect: { width: 300, height: 50 } }]));
    expect(intersectCallbacks[0].threshold).toBe(0.4);
    act(() => intersectCallbacks[0].cb([{ isIntersecting: true }]));
    const root = container.querySelector("h2 > span") as HTMLElement;
    expect(root.hasAttribute("data-run")).toBe(true);
    const svg = root.querySelector("svg");
    expect(svg?.getAttribute("aria-hidden")).toBe("true");
    expect(svg?.querySelectorAll("g[data-f]")).toHaveLength(PASS_FRAMES);
    // 40px type: 5px cells, so a 60 x 10 grid inside the 300 x 50 box.
    expect(svg?.getAttribute("viewBox")).toBe("0 0 60 10");
    expect(container.querySelector("h2")?.textContent).toBe("ทำอะไรบ้าง");
  });

  it("draws nothing for reduced motion", () => {
    reduced = true;
    const { container } = heading();
    expect(resizeCallbacks).toHaveLength(0);
    expect(container.querySelector("svg")).toBeNull();
  });

  it("covers at most 30% of the cells in any frame", () => {
    const cols = 60;
    const rows = 10;
    const layers = passLayers("steps", cols, rows, ["#a", "#b", "#c"]);
    for (let f = 0; f < PASS_FRAMES; f++) {
      const cells = layers.filter((l) => l.frame === f).reduce((n, l) => n + (l.d.match(/M/g)?.length ?? 0), 0);
      expect(cells).toBeGreaterThan(0);
      expect(cells).toBeLessThanOrEqual(Math.floor(cols * rows * PASS_COVER));
    }
  });
});

describe("PixelPassIcons", () => {
  it("draws all five icons whole on the server render and arms them after mount when below the fold", () => {
    jest.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({ top: window.innerHeight + 200 } as DOMRect);
    const { container } = render(<PixelPassIcons />);
    const root = container.firstElementChild as HTMLElement;
    expect(root.getAttribute("aria-hidden")).toBe("true");
    expect(root.querySelectorAll("svg")).toHaveLength(5);
    expect(root.hasAttribute("data-armed")).toBe(true);
    act(() => intersectCallbacks[0].cb([{ isIntersecting: true }]));
    expect(root.hasAttribute("data-run")).toBe(true);
  });

  it("stays whole and unarmed when already on screen at mount (no blink off and back in)", () => {
    jest.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({ top: 100 } as DOMRect);
    const { container } = render(<PixelPassIcons />);
    expect((container.firstElementChild as HTMLElement).hasAttribute("data-armed")).toBe(false);
    expect(intersectCallbacks).toHaveLength(0);
  });

  it("stays whole and unarmed for reduced motion", () => {
    reduced = true;
    const { container } = render(<PixelPassIcons />);
    expect((container.firstElementChild as HTMLElement).hasAttribute("data-armed")).toBe(false);
  });
});
