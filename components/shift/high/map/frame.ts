/**
 * One scroll listener and one animation frame for the whole sky. Everything that follows the scroll
 * (the focus, the belts' rocks, the rocket, the stars) subscribes here, so a frame does one pass:
 * no layout is read, only window.scrollY and the sizes each subscriber measured on resize.
 */
type FrameFn = (scrollY: number, viewH: number) => void;

const subs = new Set<FrameFn>();
let frame = 0;

function run() {
  frame = 0;
  const y = window.scrollY;
  const h = window.innerHeight;
  for (const fn of subs) fn(y, h);
}

/** Asks for one more frame: used by anything still easing after the scroll has stopped. */
export function requestSkyFrame() {
  if (!frame && subs.size) frame = window.requestAnimationFrame(run);
}

/** Calls `fn` once per frame while the page scrolls or resizes. Returns how to stop. */
export function onSkyFrame(fn: FrameFn): () => void {
  subs.add(fn);
  if (subs.size === 1) {
    window.addEventListener("scroll", requestSkyFrame, { passive: true });
    window.addEventListener("resize", requestSkyFrame);
  }
  requestSkyFrame();
  return () => {
    subs.delete(fn);
    if (subs.size) return;
    window.removeEventListener("scroll", requestSkyFrame);
    window.removeEventListener("resize", requestSkyFrame);
    if (frame) window.cancelAnimationFrame(frame);
    frame = 0;
  };
}

/**
 * Where an element's top is on the page and how wide it is, kept up to date on resize only.
 * `skyY` turns a scroll position into the point of the sky that is in the middle of the screen.
 */
export function trackBox(el: Element, skyW: number) {
  const box = { top: 0, width: 0 };
  const measure = () => {
    const rect = el.getBoundingClientRect();
    box.top = rect.top + window.scrollY;
    box.width = rect.width;
    requestSkyFrame();
  };
  measure();
  const watch = new ResizeObserver(measure);
  watch.observe(el);
  watch.observe(document.documentElement);
  return {
    skyY: (scrollY: number, viewH: number) => (box.width ? ((scrollY + viewH / 2 - box.top) * skyW) / box.width : 0),
    /** Screen pixels per sky unit. */
    scale: () => (box.width ? box.width / skyW : 1),
    stop: () => watch.disconnect(),
  };
}
