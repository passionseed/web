/** How long the page must be left alone, after it has loaded, before the living planet may start. */
export const QUIET_MS = 5000;

const TOUCHES = ["pointerdown", "touchstart", "keydown", "focusin"] as const;

type NavigatorHints = Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };

/** People and devices that keep the still picture. Reads hints only, so it costs nothing. */
export function keepsStill(): boolean {
  const { deviceMemory, connection, hardwareConcurrency } = navigator as NavigatorHints;
  return (
    window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
    connection?.saveData === true ||
    (deviceMemory !== undefined && deviceMemory <= 4) ||
    (hardwareConcurrency !== undefined && hardwareConcurrency < 4)
  );
}

/** Runs in a worker: answers with the graphics chip's name, or "" without WebGL. */
const PROBE = `
  let name = "";
  try {
    const gl = new OffscreenCanvas(1, 1).getContext("webgl2", { failIfMajorPerformanceCaveat: true });
    const info = gl && gl.getExtension("WEBGL_debug_renderer_info");
    if (gl) name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  } catch {}
  postMessage(name);
`;

/** Whether a renderer name is a real graphics chip, not the processor pretending to be one. */
export function isGraphicsChip(renderer: string): boolean {
  return renderer !== "" && !/swiftshader|llvmpipe|softpipe|software|basic render/i.test(renderer);
}

/**
 * Whether this browser draws WebGL on a real graphics chip. Without one, just
 * asking took 8 seconds in a test and froze the page, so a worker asks. A
 * browser that cannot (iOS before 17) counts as no.
 */
function hasGraphicsChip(): Promise<boolean> {
  return new Promise((resolve) => {
    const address = URL.createObjectURL(new Blob([PROBE], { type: "text/javascript" }));
    const worker = new Worker(address);
    const answer = (yes: boolean) => {
      worker.terminate();
      URL.revokeObjectURL(address);
      resolve(yes);
    };
    worker.onmessage = ({ data }) => answer(isGraphicsChip(String(data)));
    worker.onerror = () => answer(false);
  });
}

/**
 * Calls `start` once the page has loaded, been left alone for a while, gone
 * idle and shown it has a graphics chip. The first touch, key or focus calls
 * it off, before or after it started, because from then on the person is
 * signing in.
 */
export function whenQuiet({ start, stop }: { start: () => void; stop: () => void }): () => void {
  if (keepsStill()) return () => undefined;

  let off = false;
  let timer = 0;
  const ask = async () => {
    if (!off && (await hasGraphicsChip().catch(() => false)) && !off) start();
  };
  const wait = () => {
    timer = window.setTimeout(() => {
      // Safari has no requestIdleCallback; there, the quiet wait is enough.
      if (typeof window.requestIdleCallback === "function") window.requestIdleCallback(() => void ask());
      else void ask();
    }, QUIET_MS);
  };
  const cleanUp = () => {
    off = true;
    window.clearTimeout(timer);
    window.removeEventListener("load", wait);
    TOUCHES.forEach((type) => window.removeEventListener(type, callOff, true));
  };
  const callOff = () => {
    cleanUp();
    stop();
  };

  TOUCHES.forEach((type) => window.addEventListener(type, callOff, { capture: true, passive: true }));
  if (document.readyState === "complete") wait();
  else window.addEventListener("load", wait, { once: true });
  return cleanUp;
}
