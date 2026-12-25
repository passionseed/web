import type { TownScene } from "@/lib/next/world/scene";
import { PANES, drawBuilding } from "./buildings";
import { drawGround } from "./ground";
import { CANAL_HALF, GATE_Y, SEA_Y, TOWN_H, canalHalf, canalX, spotOf } from "./layout";
import { lightAt } from "./light";
import { dither, hash, rect, type Ctx } from "./pen";
import { bodyRects, BODY_H } from "./people";
import { drawBoat, drawGate, drawMist, drawSign, drawSteam } from "./props";

export interface Frame {
  scene: TownScene;
  /** The town's width in art pixels. */
  width: number;
  /** Which part to draw. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Set when the canvas holds the whole town and only the part on screen is redrawn. */
  whole?: boolean;
  hour: number;
  /** Counts up about eight times a second. */
  tick: number;
  gate: number;
  /** Boats on their way: where each one started, and how far it has got (0 to 1). */
  sailing?: Record<string, { from: string; done: number }>;
}

let still: { key: string; canvas: HTMLCanvasElement } | undefined;

/** Land and buildings change only when the world does, so they're drawn once and kept. */
function stillLayer({ scene, width }: Frame): HTMLCanvasElement {
  const key = `${width}|${scene.places.map((item) => `${item.asking ? 1 : 0}${item.kept ? 1 : 0}${item.stopped ? 1 : 0}`).join("")}`;
  if (still?.key === key) return still.canvas;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = TOWN_H;
  const ctx = canvas.getContext("2d")!;
  const spots = scene.places.map((item) => ({ item, spot: spotOf(item.place, width) }));
  const solid = (x: number, y: number) => spots.some(({ spot }) => x > spot.x - 6 && x < spot.x + spot.w + 6 && y > spot.y - 56 && y < spot.y + 20);
  drawGround(ctx, width, solid, spots.filter(({ item }) => item.place.kind !== "foodboat").map(({ item, spot }) => ({ x: spot.x, y: spot.y, left: item.place.side === "left" })));
  for (const { item, spot } of spots.sort((a, b) => a.spot.y - b.spot.y)) drawBuilding(ctx, item.place.kind, spot.x, spot.y, item);
  still = { key, canvas };
  return canvas;
}

function water(ctx: Ctx, frame: Frame): void {
  const { width, tick, y: top, h } = frame;
  for (let i = 0; i < 190; i += 1) {
    const y = Math.floor((hash(i, 3, 51) * TOWN_H + tick * (0.35 + hash(i, 4, 51) * 0.3)) % TOWN_H);
    if (y < top || y > top + h) continue;
    const half = y > SEA_Y + 20 ? width / 2 : canalHalf(y) - 3;
    const x = Math.round(canalX(width, y) + (hash(i, 5, 51) * 2 - 1) * half);
    if ((tick + i * 5) % 26 < 15) rect(ctx, x, y, 2 + (i % 3), 1, i % 4 ? "#86c4b7" : "#cfeae0");
  }
}

function sail(frame: Frame, teamId: string, placeId: string): { x: number; y: number; moving: boolean } {
  const at = (id: string, lane = 0) => {
    const place = frame.scene.places.find((item) => item.place.id === id)?.place ?? frame.scene.places[0].place;
    const spot = spotOf(place, frame.width);
    return { x: spot.dockX, y: spot.dockY + lane };
  };
  const lane = teamId === "t-blue" ? 12 : teamId === "t-green" ? 24 : 0;
  const crowd = placeId === "workshop" ? lane : 0;
  const to = at(placeId, crowd);
  const trip = frame.sailing?.[teamId];
  if (!trip || trip.done >= 1) return { ...to, moving: false };
  const from = at(trip.from, trip.from === "workshop" ? lane : 0);
  const eased = trip.done < 0.5 ? 2 * trip.done * trip.done : 1 - (-2 * trip.done + 2) ** 2 / 2;
  const y = from.y + (to.y - from.y) * eased;
  // Out to the middle of the canal, along it, then in to the other side.
  const middle = canalX(frame.width, y) - 12;
  const out = Math.min(1, Math.min(eased, 1 - eased) * 6);
  const side = eased < 0.5 ? from.x : to.x;
  return { x: side + (middle - side) * out, y, moving: true };
}

function actors(ctx: Ctx, frame: Frame): void {
  const { scene, width, tick } = frame;
  const drawn: { y: number; draw: () => void }[] = [];
  const boats = new Map<string, { x: number; y: number; moving: boolean }>();
  for (const { team, placeId } of scene.boats) {
    const at = sail(frame, team.id, placeId);
    boats.set(team.id, at);
    drawn.push({ y: at.y, draw: () => {
      drawBoat(ctx, Math.round(at.x), Math.round(at.y), team.boat, (tick + at.y) % 12 < 6 ? 0 : 1);
      if (at.moving) for (let i = 0; i < 4; i += 1) rect(ctx, Math.round(at.x) + 3 + ((tick * 3 + i * 5) % 18), Math.round(at.y) + 3 + i, 3, 1, "#cfeae0");
    } });
  }
  const crowd = new Map<string, number>();
  for (const { person, placeId } of scene.people) {
    const place = scene.places.find((item) => item.place.id === placeId)?.place;
    if (!place) continue;
    const boat = person.teamId ? boats.get(person.teamId) : undefined;
    if (boat?.moving) continue;
    const index = crowd.get(placeId) ?? 0;
    crowd.set(placeId, index + 1);
    const spot = spotOf(place, width);
    const away = place.side === "left" ? -1 : 1;
    const x = spot.standX + away * (index % 5) * 9 - 3;
    const y = spot.standY + (index % 2) * 3 + Math.floor(index / 5) * 6;
    const making = scene.boats.some((item) => item.team.id === person.teamId && item.making);
    const breathe = (tick + index * 7) % 22 < 11 ? 0 : 1;
    drawn.push({ y, draw: () => {
      rect(ctx, x, y, 7, 1, "rgba(38,42,52,0.3)");
      for (const [px, py, w, h, fill] of bodyRects(person.look)) rect(ctx, x + px, y - BODY_H + py + (py < 11 ? breathe : 0), w, h, fill);
      if (making) hammer(ctx, x + 6, y, (tick + index * 3) % 8);
    } });
  }
  for (const { place, asking } of scene.places) {
    if (!asking) continue;
    const spot = spotOf(place, width);
    const x = place.side === "left" ? spot.x + 4 : spot.x + spot.w - 16;
    drawn.push({ y: spot.y + 12, draw: () => drawSign(ctx, x, spot.y + 12, (tick >> 3) % 6 === 0 ? 1 : 0) });
  }
  for (const item of drawn.sort((a, b) => a.y - b.y)) item.draw();
}

/** Someone at work: up, down, a spark. */
function hammer(ctx: Ctx, x: number, y: number, beat: number): void {
  const up = beat < 4;
  rect(ctx, x + 1, y - (up ? 12 : 7), 1, 5, "#7d5337");
  rect(ctx, x, y - (up ? 13 : 8), 4, 2, "#5b5f66");
  rect(ctx, x + 1, y - 2, 5, 2, "#a37b4d");
  if (beat === 4 || beat === 5) {
    rect(ctx, x + 5, y - 5, 1, 1, "#fff2bd");
    rect(ctx, x + 1, y - 4, 1, 1, "#ffc46b");
    rect(ctx, x + 6, y - 8, 1, 1, "#ffc46b");
  }
}

let halo: HTMLCanvasElement | undefined;
/** A pool of lamplight: a dithered disc, not a blur. */
function lampPool(): HTMLCanvasElement {
  if (halo) return halo;
  halo = document.createElement("canvas");
  halo.width = halo.height = 48;
  const ctx = halo.getContext("2d")!;
  for (let y = 0; y < 48; y += 1) for (let x = 0; x < 48; x += 1) {
    const near = 1 - Math.hypot(x - 23.5, (y - 23.5) * 1.5) / 24;
    if (dither(x, y, near * 1.1)) rect(ctx, x, y, 1, 1, "rgba(255, 204, 128, 0.42)");
  }
  return halo;
}

function lamps(ctx: Ctx, frame: Frame, amount: number): void {
  const { scene, width, tick } = frame;
  scene.places.forEach(({ place, kept }, index) => {
    if (place.behindGate && frame.gate < 0.6) return;
    const level = Math.max(kept ? 0.55 : 0, amount);
    if (level < 0.12) return;
    const spot = spotOf(place, width);
    PANES[place.kind].forEach(([px, py, w, h], pane) => {
      if (hash(index, pane, 61) > level + 0.25) return;
      // A big opening glows from inside; a small window is simply lit.
      ctx.globalAlpha = Math.min(1, 0.35 + level * 0.6) * (w * h > 150 ? 0.5 : 1);
      rect(ctx, spot.x + px, spot.y + py, w, h, pane % 2 ? "#ffd58a" : "#ffc46b");
      ctx.globalAlpha = 1;
    });
    if (amount > 0.4) {
      // Around the lamp post by the canal, so it never sits on anyone's face
      const post = place.side === "left" ? canalX(width, spot.y - 10) - CANAL_HALF - 4 : canalX(width, spot.y - 10) + CANAL_HALF + 4;
      if (place.kind !== "foodboat") ctx.drawImage(lampPool(), post - 23, spot.y - 38);
      // The light on the water
      const x = place.side === "left" ? canalX(width, spot.y) - CANAL_HALF + 6 : canalX(width, spot.y) + CANAL_HALF - 12;
      for (let i = 0; i < 9; i += 1) if ((tick + i * 3 + index) % 7 > 1) rect(ctx, x + ((i * 5 + tick) % 3), spot.y + 14 + i * 3, 5 - (i >> 1 ? 1 : 0), 1, "rgba(255, 196, 112, 0.6)");
    }
  });
}

function birds(ctx: Ctx, frame: Frame): void {
  for (let i = 0; i < 2; i += 1) {
    const x = Math.round(((frame.tick * 0.9 + i * 13) % (frame.width + 60)) - 30);
    const y = frame.y + Math.round(frame.h * 0.3) + i * 9 + Math.round(Math.sin((frame.tick + i * 6) / 9) * 4);
    const up = (frame.tick + i * 2) % 4 < 2;
    rect(ctx, x, y, 2, 1, "#fbf6ea");
    rect(ctx, x + 3, y, 2, 1, "#fbf6ea");
    rect(ctx, x + 2, y + (up ? 1 : 0), 1, 1, "#fbf6ea");
    if (up) rect(ctx, x, y - 1, 1, 1, "#fbf6ea");
    if (up) rect(ctx, x + 4, y - 1, 1, 1, "#fbf6ea");
  }
}

/** Draws one frame of the town, or of the part around one building. */
export function paintTown(ctx: Ctx, frame: Frame): void {
  const { x, y, w, h, tick } = frame;
  const light = lightAt(frame.hour);
  ctx.imageSmoothingEnabled = false;
  ctx.save();
  if (!frame.whole) ctx.translate(-x, -y);
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.drawImage(stillLayer(frame), x, y, w, h, x, y, w, h);
  water(ctx, frame);
  if (y < GATE_Y + 30) drawGate(ctx, frame.width, frame.gate, tick);
  actors(ctx, frame);
  for (const { place, asking } of frame.scene.places) {
    if (place.kind !== "noodles" || asking) continue;
    const spot = spotOf(place, frame.width);
    drawSteam(ctx, spot.x + 14, spot.y - 15, tick);
  }
  if (light.lamps < 0.9) birds(ctx, frame);
  ctx.globalCompositeOperation = "multiply";
  ctx.fillStyle = light.tint;
  ctx.fillRect(x, y, w, h);
  ctx.globalCompositeOperation = "source-over";
  // Mist is lit by the sky, not by the ground's colour, so it goes on after the light.
  if (y < GATE_Y) {
    ctx.globalAlpha = 1 - light.lamps * 0.45;
    drawMist(ctx, frame.width, frame.gate, tick);
    ctx.globalAlpha = 1;
  }
  lamps(ctx, frame, light.lamps);
  ctx.restore();
}
