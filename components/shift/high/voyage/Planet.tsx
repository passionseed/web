"use client";

import { finished } from "@/lib/shift-high/voyage";
import { planetSrc, type Stretch, stretchOf } from "@/lib/shift-high/voyageScene";

import v from "./sky.module.css";
import { useVoyage } from "./VoyageProvider";

/** Saturn's ring reaches past its box, so its globe is as large as the others'. */
const RINGED = 6;

/** One real body, `size` pixels across, in the colour the team flies in. Decoration: its name is always beside it. */
export function Planet({ n, size, stretch }: { n: number; size: number; stretch?: Stretch }) {
  const { mine } = useVoyage();
  return (
    <span className={v.planet} data-ringed={n === RINGED ? "true" : undefined} style={{ width: size, height: size }} aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={planetSrc(n, stretch ?? stretchOf(finished(mine).length))} alt="" width={320} height={320} />
    </span>
  );
}
