import { scrollToCentre } from "@/lib/shift-island/live/world";

import { CLOSE_SCALE, HUD_ROOM, HUD_ROOM_MINE, SCREEN_ROOM, START_TARGET, canZoom, fitScale, immersiveLayout, startsWhole, type ImmersiveInput } from "../live/layout";
import { PICTURE_SIZE, plotHotspots } from "../model";

const NONE = { top: 0, right: 0, bottom: 0, left: 0 };
const PHONE: ImmersiveInput = { viewW: 390, viewH: 844, dpr: 3, sceneW: 1152, sceneH: 1600, safe: { top: 47, right: 0, bottom: 34, left: 0 }, whole: false };
const DESKTOP: ImmersiveInput = { viewW: 1440, viewH: 900, dpr: 2, sceneW: 1600, sceneH: 1152, safe: NONE, whole: true };

describe("the full-screen island's layout", () => {
  it("fills the whole screen on a phone: the world is at least the screen, the island sits in it", () => {
    const whole = immersiveLayout({ ...PHONE, whole: true });
    expect(whole.world).toEqual({ w: 390, h: 844 });
    expect(whole.fits).toBe(true);
    // Centred between the title card and the control bar, clear of the notch and the home bar.
    expect(whole.island.x).toBeCloseTo((390 - whole.island.w) / 2, 0);
    expect(whole.island.y).toBeGreaterThanOrEqual(PHONE.safe.top + HUD_ROOM.top);
    expect(whole.island.y + whole.island.h).toBeLessThanOrEqual(844 - PHONE.safe.bottom - HUD_ROOM.bottom + 1);
  });

  it("starts a phone close up, at a scale where no two 48px plot buttons overlap, and pans past every edge", () => {
    const close = immersiveLayout(PHONE);
    expect(close.scale).toBe(CLOSE_SCALE);
    expect(close.world.w).toBeGreaterThan(390);
    expect(close.world.h).toBe(Math.ceil(1600 + PHONE.safe.top + HUD_ROOM.top + PHONE.safe.bottom + HUD_ROOM.bottom));
    const hs = plotHotspots(
      Array.from({ length: 40 }, (_, i) => ({ slot: i + 1, element: "fire" as const })),
      "portrait"
    );
    const w = close.island.w;
    const h = close.island.h;
    for (const a of hs) {
      for (const b of hs) {
        if (a.slot >= b.slot) continue;
        const dx = (Math.abs(a.x + a.w / 2 - (b.x + b.w / 2)) * w) / 100;
        const dy = (Math.abs(a.y + a.h / 2 - (b.y + b.h / 2)) * h) / 100;
        // Neighbours sit exactly 48 native px apart; the hotspots' percent boxes round to 0.01%.
        expect(dx >= 47.5 || dy >= 47.5).toBe(true);
      }
    }
  });

  it("covers the world with the canvas: the crop reaches every edge in whole native pixels", () => {
    for (const input of [PHONE, { ...PHONE, whole: true }, DESKTOP]) {
      const l = immersiveLayout(input);
      expect(Number.isInteger(l.frame.x) && Number.isInteger(l.frame.y) && Number.isInteger(l.frame.w) && Number.isInteger(l.frame.h)).toBe(true);
      expect(l.canvas.x).toBeLessThanOrEqual(0.001);
      expect(l.canvas.y).toBeLessThanOrEqual(0.001);
      expect(l.canvas.x + l.canvas.w).toBeGreaterThanOrEqual(l.world.w - 0.001);
      expect(l.canvas.y + l.canvas.h).toBeGreaterThanOrEqual(l.world.h - 0.001);
      // Less than one native pixel of overhang.
      expect(l.canvas.x).toBeGreaterThan(-l.scale);
    }
  });

  it("fits the landscape island to a desktop and offers the close-up there only as a choice", () => {
    const l = immersiveLayout(DESKTOP);
    expect(l.fits).toBe(true);
    expect(l.world).toEqual({ w: 1440, h: 900 });
    expect(l.scale).toBeCloseTo(fitScale(DESKTOP), 6);
    expect(canZoom(DESKTOP)).toBe(true);
    // A screen big enough for the island at close scale has nothing to toggle.
    expect(canZoom({ ...DESKTOP, viewW: 2560, viewH: 1440 })).toBe(false);
  });

  it("opens a phone turned sideways close up, where the whole island's plots would be about 6px wide", () => {
    const landscape = plotHotspots(
      Array.from({ length: 40 }, (_, i) => ({ slot: i + 1, element: "fire" as const })),
      "landscape"
    );
    const { width, height } = PICTURE_SIZE.landscape;
    const smallest = Math.min(...landscape.map((h) => Math.min((h.w / 100) * width, (h.h / 100) * height)));
    // An iPhone 14 sideways: 844 x 390 with the notch and home bar insets.
    const sideways: ImmersiveInput = { viewW: 844, viewH: 390, dpr: 3, sceneW: width, sceneH: height, safe: { top: 0, right: 47, bottom: 21, left: 47 }, whole: true };
    expect(fitScale(sideways) * smallest).toBeLessThan(START_TARGET.fine);
    expect(startsWhole(sideways, smallest, true)).toBe(false);
    // A tablet with touch still starts close up; a desktop or a laptop with a mouse starts on the whole island.
    expect(startsWhole({ ...sideways, viewW: 1366, viewH: 1024, safe: NONE }, smallest, true)).toBe(false);
    expect(startsWhole(DESKTOP, smallest, false)).toBe(true);
    expect(startsWhole({ ...DESKTOP, viewW: 1280, viewH: 720 }, smallest, false)).toBe(true);
    // A short window with a mouse falls back to the close-up too.
    expect(startsWhole({ ...DESKTOP, viewW: 1024, viewH: 520 }, smallest, false)).toBe(false);
    // No plots yet: nothing to tap, the whole island.
    expect(startsWhole(sideways, Infinity, true)).toBe(true);
  });

  it("keeps a signed-in student's folded title card, with its plot button, off the whole island", () => {
    const l = immersiveLayout({ ...DESKTOP, room: HUD_ROOM_MINE });
    expect(l.island.y).toBeGreaterThanOrEqual(HUD_ROOM_MINE.top);
    expect(HUD_ROOM_MINE.top).toBeGreaterThanOrEqual(HUD_ROOM.top + 48);
  });

  it("keeps the shared screen's level strip clear of the island", () => {
    const l = immersiveLayout({ ...DESKTOP, viewW: 1920, viewH: 1080, room: SCREEN_ROOM });
    expect(l.island.y + l.island.h).toBeLessThanOrEqual(1080 - SCREEN_ROOM.bottom + 1);
    expect(l.island.h).toBeGreaterThan(900);
  });

  it("works with SHIFT's scrollToCentre: a plot lands in the middle of a phone", () => {
    const l = immersiveLayout(PHONE);
    const at = scrollToCentre(l, { w: 390, h: 844 }, { x: 50, y: 50 }, PHONE.safe);
    expect(at.left).toBeCloseTo(l.island.x + l.island.w / 2 - 195, 0);
    expect(at.top).toBeGreaterThan(0);
    expect(PICTURE_SIZE.portrait).toEqual({ width: 1152, height: 1600 });
  });
});
