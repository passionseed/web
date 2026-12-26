/** How long a flick takes to settle back into the drift. */
const SETTLE_MS = 420;
/** Sideways travel, in pixels, before a touch counts as a swipe. */
const SLOP = 6;

/**
 * Hands the film's CSS drift to the visitor: drag, flick, sideways wheel and
 * arrow keys all move the same endless animation, so nothing ever jumps, and it
 * drifts on when they let go. The browser runs the drift off the main thread;
 * this code only works while someone is moving it.
 */
export function steerFilm(strip: HTMLElement, track: HTMLElement) {
  const drift = track.getAnimations().find((a) => (a as CSSAnimation).animationName === "home-film-drift");
  const loop = Number(drift?.effect?.getComputedTiming().duration);
  if (!drift || !loop) return null;

  let paused = false;
  let frame = 0;
  let drag: { id: number; x: number; y: number; on: boolean; speed: number; at: number } | null = null;

  /** Drift time per pixel. The track is two identical rolls and one loop is one roll. */
  const msPerPx = () => loop / (track.scrollWidth / 2);
  /** Stays between loop 1 and loop 2, so moving back never runs out of film. */
  const shift = (px: number) => {
    const t = Number(drift.currentTime ?? 0) - px * msPerPx();
    drift.currentTime = (((t % loop) + loop) % loop) + loop;
  };
  const rest = () => (paused ? drift.pause() : drift.play());
  const stop = () => {
    cancelAnimationFrame(frame);
    drift.pause();
  };
  /** Runs on at `speed` (pixels per ms) and eases back into the drift. */
  const flick = (speed: number) => {
    stop();
    let v = speed;
    let last = performance.now();
    const step = (now: number) => {
      const dt = Math.min(now - last, 50);
      last = now;
      shift(v * dt);
      v *= Math.exp(-dt / SETTLE_MS);
      if (Math.abs(v) > 0.03) frame = requestAnimationFrame(step);
      else rest();
    };
    frame = requestAnimationFrame(step);
  };

  const onDown = (e: PointerEvent) => {
    if (e.isPrimary && e.button === 0) drag = { id: e.pointerId, x: e.clientX, y: e.clientY, on: false, speed: 0, at: e.timeStamp };
  };
  const onMove = (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x;
    if (!drag.on) {
      if (Math.abs(dx) < SLOP || Math.abs(dx) < Math.abs(e.clientY - drag.y)) return;
      drag.on = true;
      strip.setPointerCapture(e.pointerId);
      stop();
    }
    shift(dx);
    const dt = Math.max(1, e.timeStamp - drag.at);
    drag.speed = drag.speed * 0.6 + (dx / dt) * 0.4;
    drag.x = e.clientX;
    drag.at = e.timeStamp;
  };
  const onUp = (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.id) return;
    // A finger that stopped before lifting is placing the film, not throwing it.
    if (drag.on) flick(e.timeStamp - drag.at > 80 ? 0 : Math.max(-2.5, Math.min(2.5, drag.speed)));
    drag = null;
  };
  const onWheel = (e: WheelEvent) => {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    e.preventDefault(); // or the browser goes back a page
    shift(-e.deltaX);
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const photo = track.querySelector("li")?.offsetWidth ?? 300;
    flick(((e.key === "ArrowLeft" ? 1 : -1) * photo) / SETTLE_MS);
  };

  strip.addEventListener("pointerdown", onDown);
  strip.addEventListener("pointermove", onMove);
  strip.addEventListener("pointerup", onUp);
  strip.addEventListener("pointercancel", onUp);
  strip.addEventListener("wheel", onWheel, { passive: false });
  strip.addEventListener("keydown", onKey);

  return {
    setPaused(next: boolean) {
      paused = next;
      cancelAnimationFrame(frame);
      rest();
    },
    stop() {
      cancelAnimationFrame(frame);
      strip.removeEventListener("pointerdown", onDown);
      strip.removeEventListener("pointermove", onMove);
      strip.removeEventListener("pointerup", onUp);
      strip.removeEventListener("pointercancel", onUp);
      strip.removeEventListener("wheel", onWheel);
      strip.removeEventListener("keydown", onKey);
    },
  };
}
