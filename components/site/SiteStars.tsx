"use client";

import { useEffect, useRef } from "react";

import { onSkyFrame } from "@/components/shift/high/map/frame";

/**
 * Stars nearest first: how fast each layer moves next to the page (1 would be with it), and the
 * height its pattern repeats at. The same three layers as the SHIFT High map, so the site and the
 * map share one sky.
 */
const LAYERS = [
  { speed: 0.82, tile: 600 },
  { speed: 0.64, tile: 330 },
  { speed: 0.44, tile: 170 },
] as const;

/**
 * The night behind a page in the site look: three layers of stars pinned to the screen that drift
 * apart as the page scrolls (Big, 2026-12-21: "need stars and parallax"). Each layer is one screen
 * plus one repeat tall and slides back a repeat when it gets there, so a phone only ever holds
 * three screen-sized layers. Scrolling writes one transform per layer per frame and nothing else;
 * readers who ask for less motion get still stars.
 */
export function SiteStars() {
  const layers = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    return onSkyFrame((scrollY) => {
      layers.current.forEach((el, i) => {
        if (!el) return;
        const { speed, tile } = LAYERS[i];
        el.style.transform = still.matches ? "" : `translate3d(0, ${(-((scrollY * speed) % tile)).toFixed(1)}px, 0)`;
      });
    });
  }, []);

  return (
    <div className="site-stars" aria-hidden="true">
      {LAYERS.map((layer, i) => (
        <div
          key={layer.tile}
          ref={(el) => {
            layers.current[i] = el;
          }}
          className="site-stars-layer"
          data-layer={i + 1}
          style={{ height: `calc(100% + ${layer.tile}px)` }}
        />
      ))}
    </div>
  );
}
