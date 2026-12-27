import { scrollToCentre } from "@/lib/shift-island/live/world";

import { CLOSE_SCALE, CLOSE_TILES, HUD_ROOM, HUD_ROOM_MINE, SCREEN_RANKING_W, SCREEN_ROOM, SCREEN_ROOM_RANKED, canZoom, closeScale, fitScale, immersiveLayout, viewCentre, type ImmersiveInput } from "../live/layout";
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

  it("fits the landscape island to a desktop when asked, and offers the close-up on every screen size", () => {
    const l = immersiveLayout(DESKTOP);
    expect(l.fits).toBe(true);
    expect(l.world).toEqual({ w: 1440, h: 900 });
    expect(l.scale).toBeCloseTo(fitScale(DESKTOP), 6);
    expect(canZoom(DESKTOP)).toBe(true);
    // Close up is a few dozen tiles across, so even a big monitor has a close-up to toggle to.
    expect(canZoom({ ...DESKTOP, viewW: 2560, viewH: 1440 })).toBe(true);
  });

  it("opens close up about CLOSE_TILES tiles across, in whole device pixels, never under CLOSE_SCALE", () => {
    // A phone: 24 tiles at CLOSE_SCALE already; the plot buttons keep their 48px floors.
    expect(closeScale(PHONE)).toBe(CLOSE_SCALE);
    // A desktop: about 36 tiles across, 5 device px per native px at 2x.
    const desk = { ...DESKTOP, whole: false };
    expect(closeScale(desk)).toBe(2.5);
    expect(immersiveLayout(desk).scale).toBe(2.5);
    expect(1440 / (closeScale(desk) * 16)).toBeCloseTo(CLOSE_TILES, 0);
    // A 1x laptop rounds down to whole pixels; a phone turned sideways stays close too.
    expect(closeScale({ ...desk, viewW: 1280, viewH: 720, dpr: 1 })).toBe(2);
    const sideways: ImmersiveInput = { viewW: 844, viewH: 390, dpr: 3, sceneW: 1600, sceneH: 1152, safe: { top: 0, right: 47, bottom: 21, left: 47 }, whole: false };
    expect(closeScale(sideways)).toBeGreaterThanOrEqual(CLOSE_SCALE);
    for (const input of [PHONE, desk, sideways]) expect((closeScale(input) * input.dpr) % 1).toBe(0);
    // A fractional-dpr Android rounds CLOSE_SCALE up to whole device pixels (3 px per native px, not 2.625).
    const pixel = { ...PHONE, viewW: 412, viewH: 915, dpr: 2.625 };
    expect(closeScale(pixel)).toBeCloseTo(3 / 2.625, 9);
    expect(Math.round(closeScale(pixel) * pixel.dpr * 1e9) / 1e9 % 1).toBe(0);
    // Never smaller than the whole island on a screen bigger than it.
    const huge = { ...desk, viewW: 8000, viewH: 8000, dpr: 1 };
    expect(closeScale(huge)).toBeGreaterThanOrEqual(fitScale(huge));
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

  it("keeps the point in the middle of the view when a desktop window crosses a scale step", () => {
    const view = (input: ImmersiveInput) => ({ w: input.viewW, h: input.viewH });
    const wide = { ...DESKTOP, whole: false };
    const narrow = { ...wide, viewW: 1100 };
    const before = immersiveLayout(wide);
    const after = immersiveLayout(narrow);
    expect(after.scale).not.toBe(before.scale);
    const target = { x: 30, y: 62 };
    const scroll = scrollToCentre(before, view(wide), target, NONE);
    const kept = viewCentre(before, view(wide), scroll, NONE);
    expect(kept.x).toBeCloseTo(target.x, 0);
    expect(kept.y).toBeCloseTo(target.y, 0);
    // The same plot sits in the middle of the narrower window.
    const again = scrollToCentre(after, view(narrow), kept, NONE);
    expect(viewCentre(after, view(narrow), again, NONE).x).toBeCloseTo(target.x, 0);
  });

  it("keeps the shared screen's ranking panel clear of the island", () => {
    const l = immersiveLayout({ ...DESKTOP, viewW: 1920, viewH: 1080, room: SCREEN_ROOM_RANKED });
    expect(l.fits).toBe(true);
    expect(l.island.x + l.island.w).toBeLessThanOrEqual(1920 - 16 - SCREEN_RANKING_W);
    expect(l.island.x).toBeGreaterThanOrEqual(16);
  });

  it("works with SHIFT's scrollToCentre: a plot lands in the middle of a phone", () => {
    const l = immersiveLayout(PHONE);
    const at = scrollToCentre(l, { w: 390, h: 844 }, { x: 50, y: 50 }, PHONE.safe);
    expect(at.left).toBeCloseTo(l.island.x + l.island.w / 2 - 195, 0);
    expect(at.top).toBeGreaterThan(0);
    expect(PICTURE_SIZE.portrait).toEqual({ width: 1152, height: 1600 });
  });
});
