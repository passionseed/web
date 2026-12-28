"use client";

import { useEffect, useRef } from "react";

import { onSkyFrame, trackBox } from "@/components/shift/high/map/frame";
import { staticFile } from "@/lib/media/static-file";
import styles from "./healthcare.module.css";

/** The hackathon's own sea animals, drawn for it in 2026. Sizes are the files' pixels. */
const ANIMALS = {
  jellyfish: { src: "/hackathon/healthcare/jellyfish.webp", width: 728, height: 819 },
  "moon-jelly": { src: "/hackathon/healthcare/moon-jelly.webp", width: 760, height: 635 },
  "sea-angel": { src: "/hackathon/healthcare/sea-angel.webp", width: 596, height: 808 },
  whale: { src: "/hackathon/gallery/mascot-frames/0001.webp", width: 240, height: 240 },
} as const;

/**
 * One animal in the water: it swims on the spot while it is on screen, and `depth` is how much of
 * the scroll it lags behind the page (further away = more). `className` places and sizes it.
 */
export function Creature({
  animal,
  className,
  depth = 0.12,
  eager = false,
}: {
  animal: keyof typeof ANIMALS;
  className: string;
  depth?: number;
  eager?: boolean;
}) {
  const place = useRef<HTMLDivElement>(null);
  const drift = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = place.current;
    if (!el) return;
    const seen = new IntersectionObserver(([entry]) => el.toggleAttribute("data-swim", entry.isIntersecting), {
      rootMargin: "15%",
    });
    seen.observe(el);

    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    const box = trackBox(el, 1);
    const stop = onSkyFrame((scrollY, viewH) => {
      if (!drift.current || !el.hasAttribute("data-swim")) return;
      // How far the middle of the screen is past the animal's top, in pixels.
      const past = box.skyY(scrollY, viewH) * box.scale();
      drift.current.style.transform = still.matches ? "" : `translate3d(0, ${(past * depth).toFixed(1)}px, 0)`;
    });
    return () => {
      seen.disconnect();
      box.stop();
      stop();
    };
  }, [depth]);

  const { src, width, height } = ANIMALS[animal];
  return (
    <div ref={place} className={`${styles.creature} ${className}`} aria-hidden="true">
      <div ref={drift}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={staticFile(src)}
          alt=""
          width={width}
          height={height}
          loading={eager ? "eager" : "lazy"}
          decoding="async"
          data-animal={animal}
        />
      </div>
    </div>
  );
}
