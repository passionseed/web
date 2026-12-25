"use client";

import { placeOf } from "@/lib/next/world/select";
import { useWorld } from "@/lib/next/world/store";

/** The building itself, as it is right now, across the top of its pages. The drawing comes with the town. */
export function PlaceView({ placeId, height = 200 }: { placeId: string; height?: number }) {
  const { world } = useWorld();
  const place = placeOf(world, placeId);
  if (!place) return null;
  return <div role="img" aria-label={place.name} style={{ height, background: "#2f5d5c" }} />;
}
