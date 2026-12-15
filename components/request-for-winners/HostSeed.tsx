"use client";

import { motionValue } from "framer-motion";
import { useEffect, useRef, useState } from "react";

import { PSeed, idleFrame, usePseedBeat } from "./rocket/MissionControl";

/** The host P'Seed with the mic, standing by the questions. Its clock runs only while it is on screen. */
export function HostSeed() {
  const ref = useRef<HTMLDivElement>(null);
  const [seen] = useState(() => motionValue(0));
  useEffect(() => {
    const io = new IntersectionObserver(([entry]) => seen.set(entry.isIntersecting ? 1 : 0));
    if (ref.current) io.observe(ref.current);
    return () => io.disconnect();
  }, [seen]);
  const beat = usePseedBeat(seen);
  // Talks for a moment, then listens.
  const talking = beat >= 0 && beat % 48 < 18;
  return (
    <div ref={ref}>
      <PSeed frame={talking ? (beat % 4 < 2 ? "talk" : "idle") : idleFrame(beat, 5)} step={2} wideStep={4} />
    </div>
  );
}
