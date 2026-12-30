"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { frameOf } from "@/components/next/town/art/layout";
import { paintTown } from "@/components/next/town/art/paint";
import { useTicker } from "@/components/next/town/useTicker";
import { hourOf } from "@/lib/next/world/dates";
import { sceneOf } from "@/lib/next/world/scene";
import { placeOf } from "@/lib/next/world/select";
import { useWorld } from "@/lib/next/world/store";

const ZOOM = 3;
const TOWN_W = 195;

/** The building itself, as it is right now, across the top of its pages: you walked in. */
export function PlaceView({ placeId, height = 210 }: { placeId: string; height?: number }) {
  const { world, me } = useWorld();
  const place = placeOf(world, placeId);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [wide, setWide] = useState(130);
  const scene = useMemo(() => sceneOf(world, me), [world, me]);

  useEffect(() => {
    const fit = () => setWide(Math.min(TOWN_W, Math.ceil(window.innerWidth / ZOOM)));
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);

  const tall = Math.round(height / ZOOM);
  useTicker(canvas, (tick) => {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx || !place) return;
    paintTown(ctx, { scene, width: TOWN_W, ...frameOf(place, TOWN_W, wide, tall), w: wide, h: tall, hour: hourOf(world.now), tick, gate: scene.gateOpen ? 1 : 0 });
  });

  if (!place) return null;
  return (
    <div role="img" aria-label={place.name} style={{ height, overflow: "hidden", background: "#8fae69", display: "flex", justifyContent: "center" }}>
      <canvas ref={canvas} width={wide} height={tall} style={{ width: wide * ZOOM, height, imageRendering: "pixelated", flex: "none" }} />
    </div>
  );
}
