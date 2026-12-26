"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { Look, World } from "@/lib/next/types";
import { sceneOf } from "@/lib/next/world/scene";
import { personOf, placeOf } from "@/lib/next/world/select";
import { useWorld } from "@/lib/next/world/store";
import { frameOf, spotOf } from "./art/layout";
import { paintTown } from "./art/paint";
import { rect, type Ctx } from "./art/pen";
import { BODY_H, bodyRects } from "./art/people";
import { useTicker, wantsStill } from "./useTicker";

const ZOOM = 3;
const TOWN_W = 195;
const TALL = 96;
/** The busiest moment of the day: that's when you go and look. */
const NOON = 12.3;
/** One trip out and back. */
const TRIP_MS = 2300;
/** Which trips go wrong. The same every time, and never the first one. */
const WRONG = [false, true, false, true, true, false, true, false, true, false];

const CUSTOMERS: readonly Look[] = [
  { hair: "short", hairColor: "#2b1d1a", skin: "#d9a47c", top: "#5d86a8" },
  { hair: "bob", hairColor: "#3b2a22", skin: "#efc6a2", top: "#e0a63f" },
  { hair: "cap", hairColor: "#5d8f55", skin: "#b57a54", top: "#f3e6cb" },
];

export interface VisitSceneProps {
  placeId: string;
  ownerId: string;
  running: boolean;
  /** Fires each time the thing you came to count really happens. */
  onHappen: () => void;
}

function body(ctx: Ctx, look: Look, x: number, y: number, step: number): void {
  rect(ctx, x, y, 7, 1, "rgba(38,42,52,0.3)");
  for (const [px, py, w, h, fill] of bodyRects(look, step)) rect(ctx, x + px, y - BODY_H + py, w, h, fill);
}

/** The shop at its busiest, drawn large. Watch: every so often a trip goes wrong, and that's one to count. */
export function VisitScene({ placeId, ownerId, running, onHappen }: VisitSceneProps) {
  const { world, me } = useWorld();
  const canvas = useRef<HTMLCanvasElement>(null);
  const [wide, setWide] = useState(130);
  const place = placeOf(world, placeId);
  const owner = personOf(world, ownerId);
  const scene = useMemo(() => {
    const all = sceneOf(world as World, me);
    return { ...all, people: all.people.filter(({ person }) => person.id !== ownerId) };
  }, [world, me, ownerId]);
  const clock = useRef({ spent: 0, last: 0, said: -1 });
  const happen = useRef(onHappen);
  useEffect(() => { happen.current = onHappen; });

  useEffect(() => {
    const fit = () => setWide(Math.min(TOWN_W, Math.ceil(window.innerWidth / ZOOM)));
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);

  // Less motion: the picture stays still, and what happens is told in words instead (see below).
  const [told, setTold] = useState(0);
  useEffect(() => {
    if (!running || !wantsStill()) return;
    const timer = setInterval(() => { happen.current(); setTold((count) => count + 1); }, TRIP_MS * 2);
    return () => clearInterval(timer);
  }, [running]);

  useTicker(canvas, (tick, now) => {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx || !place || !owner) return;
    const state = clock.current;
    if (running && state.last) state.spent += Math.min(400, now - state.last);
    state.last = now;

    const frame = frameOf(place, TOWN_W, wide, TALL);
    paintTown(ctx, { scene, width: TOWN_W, ...frame, w: wide, h: TALL, hour: NOON, tick, gate: scene.gateOpen ? 1 : 0 });
    const spot = spotOf(place, TOWN_W);
    const seats = [{ x: spot.x + 40, y: spot.y + 23 }, { x: spot.x + 4, y: spot.y + 25 }, { x: spot.x + 22, y: spot.y + 27 }];

    ctx.save();
    ctx.translate(-frame.x, -frame.y);
    seats.forEach((seat, index) => body(ctx, CUSTOMERS[index], seat.x, seat.y, 0));

    const trip = Math.floor(state.spent / TRIP_MS);
    const t = (state.spent % TRIP_MS) / TRIP_MS;
    const wrong = WRONG[trip % WRONG.length];
    const to = seats[(trip * 2) % seats.length];
    const door = { x: spot.x + 24, y: spot.y + 9 };
    // Out, a moment at the table, and back.
    const along = t < 0.36 ? t / 0.36 : t < 0.62 ? 1 : 1 - (t - 0.62) / 0.38;
    const x = Math.round(door.x + (to.x + 9 - door.x) * along);
    const y = Math.round(door.y + (to.y - 1 - door.y) * along);
    const walking = running && along < 1 && along > 0;
    body(ctx, owner.look, x, y, walking ? 1 + (tick % 2) : 0);
    const carrying = running && (t < 0.4 || wrong);
    if (carrying) {
      rect(ctx, x + 7, y - 7, 5, 2, "#fbf3e0");
      rect(ctx, x + 8, y - 8, 3, 1, "#e0a63f");
    }
    if (running && wrong && t > 0.38 && t < 0.92) {
      // The customer shakes their head, and it goes back.
      const top = y - BODY_H - 11;
      rect(ctx, x - 1, top, 11, 9, "#fbf3e0");
      rect(ctx, x + 2, top + 9, 2, 2, "#fbf3e0");
      for (let i = 0; i < 5; i += 1) {
        rect(ctx, x + 2 + i, top + 2 + i, 1, 1, "#b8433c");
        rect(ctx, x + 6 - i, top + 2 + i, 1, 1, "#b8433c");
      }
      if (state.said !== trip) {
        state.said = trip;
        happen.current();
      }
    }
    ctx.restore();
  });

  if (!place || !owner) return null;
  return (
    <div style={{ background: "#8fae69", display: "flex", justifyContent: "center", overflow: "hidden", position: "relative" }}>
      <canvas ref={canvas} role="img" aria-label={`${place.name}ตอนที่ยุ่งที่สุด`} width={wide} height={TALL} style={{ width: wide * ZOOM, height: TALL * ZOOM, imageRendering: "pixelated", flex: "none" }} />
      <p className="sr-only" aria-live="polite">{told ? `เกิดขึ้นอีกแล้ว ครั้งที่ ${told}` : ""}</p>
    </div>
  );
}
