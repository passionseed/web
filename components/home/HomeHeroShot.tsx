"use client";

import { useEffect, useRef, type CSSProperties } from "react";

import { demoDayPhotoUrl, type DemoDayPhoto } from "@/components/hackathon/elemental/gallery/demo-day-photos";
import { onSkyFrame } from "@/components/shift/high/map/frame";
import type { HeroFocus } from "@/lib/content/home-winners";

/** How much slower than the page the photo scrolls. */
const LAG = 0.22;

/**
 * The hero's photo: a real team holding what they made. Its edges fade into
 * the night, so it is part of the page and not a picture in a box. It sinks a
 * little as the page scrolls, like the stars, while the fades stay where they
 * are; reduced motion keeps it still.
 */
export function HomeHeroShot({ photo, focus }: { photo: DemoDayPhoto; focus: HeroFocus }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    return onSkyFrame((scrollY) => {
      if (!ref.current || scrollY > window.innerHeight * 1.2) return;
      ref.current.style.transform = `translate3d(0, ${Math.max(0, scrollY) * LAG}px, 0)`;
    });
  }, []);

  return (
    <div className="home-shot">
      <div className="home-shot-fade">
        <div ref={ref} className="home-shot-move">
          {/* eslint-disable-next-line @next/next/no-img-element -- already sized WebP on our CDN */}
          <img
            src={demoDayPhotoUrl(photo.id)}
            width={photo.width}
            height={photo.height}
            alt={photo.alt}
            fetchPriority="high"
            decoding="async"
            className="home-shot-img"
            style={{ "--focus": focus.phone, "--focus-wide": focus.wide } as CSSProperties}
          />
        </div>
      </div>
    </div>
  );
}
