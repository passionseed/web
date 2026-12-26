/** @jest-environment jsdom */
import { steerFilm } from "../film-drift";

const LOOP = 1000;

function film() {
  const strip = document.createElement("div");
  const track = document.createElement("div");
  const drift = {
    animationName: "home-film-drift",
    currentTime: 0,
    effect: { getComputedTiming: () => ({ duration: LOOP }) },
    play: jest.fn(),
    pause: jest.fn(),
  };
  // Two rolls of 500px, so one pixel is 2ms of drift.
  Object.defineProperty(track, "scrollWidth", { value: 1000 });
  track.getAnimations = () => [drift as unknown as Animation];
  return { strip, track, drift };
}

const wheel = (deltaX: number, deltaY = 0) => new WheelEvent("wheel", { deltaX, deltaY, cancelable: true });

describe("steerFilm", () => {
  it("never runs out of film, however far back it is pulled", () => {
    const { strip, track, drift } = film();
    steerFilm(strip, track);
    strip.dispatchEvent(wheel(-50));
    expect(drift.currentTime).toBe(1900);
    strip.dispatchEvent(wheel(-5000));
    expect(drift.currentTime).toBe(1900);
  });

  it("leaves a wheel going down the page alone", () => {
    const { strip, track, drift } = film();
    steerFilm(strip, track);
    const down = wheel(5, 80);
    strip.dispatchEvent(down);
    expect(down.defaultPrevented).toBe(false);
    expect(drift.currentTime).toBe(0);
  });

  it("pauses and drifts on again", () => {
    const { strip, track, drift } = film();
    const steer = steerFilm(strip, track);
    steer?.setPaused(true);
    expect(drift.pause).toHaveBeenCalledTimes(1);
    steer?.setPaused(false);
    expect(drift.play).toHaveBeenCalledTimes(1);
  });

  it("does nothing when the film stands still (reduced motion)", () => {
    const { strip, track } = film();
    track.getAnimations = () => [];
    expect(steerFilm(strip, track)).toBeNull();
  });
});
