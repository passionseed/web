"use client";

import { useEffect, useState } from "react";

import { PSeed, type PseedFrame } from "@/components/request-for-winners/rocket/MissionControl";
import type { Station } from "@/lib/content/shift-high/types";

import s from "./sky.module.css";

/** How long P'Seed talks when a station opens, and how fast its mouth flaps. */
const TALK_MS = 1200;
const FLAP_MS = 150;

/**
 * P'Seed, the PassionSeed mascot, says how we help at this station: one thing to do right now, and
 * what a mentor will do with the team at the next session. It talks for a moment when the station
 * opens, then listens. Readers who ask for less motion get it still.
 */
export function SeedSays({ station }: { station: Pick<Station, "n" | "seed"> }) {
  const [frame, setFrame] = useState<PseedFrame>("idle");

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let beat = 0;
    const flap = window.setInterval(() => {
      beat += 1;
      if (beat * FLAP_MS >= TALK_MS) {
        window.clearInterval(flap);
        setFrame("idle");
        return;
      }
      setFrame(beat % 2 ? "talk" : "idle");
    }, FLAP_MS);
    return () => window.clearInterval(flap);
  }, [station.n]);

  return (
    <section className={s.seed} aria-label="พี่ Seed บอกว่าเราช่วยอะไร">
      <h3 className={s.rowLabel}>เราช่วยอะไร</h3>
      <div className={s.seedLine}>
        <PSeed frame={frame} step={2} className={s.seedArt} />
        <div className={s.bubble}>
          <p>{station.seed.now}</p>
          <p className={s.bubbleNext}>{station.seed.next}</p>
        </div>
      </div>
    </section>
  );
}
