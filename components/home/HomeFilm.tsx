"use client";

import { useEffect, useRef, type CSSProperties } from "react";

import { DEMO_DAY_PHOTOS, demoDayPhotoUrl } from "@/components/hackathon/elemental/gallery/demo-day-photos";
import { onSkyFrame } from "@/components/shift/high/map/frame";
import { HOME_GALLERY } from "@/lib/content/home";
import { HOME_FILM } from "@/lib/content/home-winners";

/** The film in its own order, minus any photo taken off the gallery page. */
const FRAMES = HOME_FILM.flatMap(({ id, focus }) => DEMO_DAY_PHOTOS.filter((p) => p.id === id).map((photo) => ({ photo, focus })));
/** Frames on screen while the film winds in: these must not wait for a scroll to load. */
const EAGER = 4;
/** How far the page's own scroll pulls the film along. */
const PULL = 0.55;

/**
 * Demo Day on one big strip of film, the first thing on the page. It winds in
 * once on load, scrolling the page pulls it along, and a swipe takes over for
 * good. Reduced motion leaves only the swipe.
 */
export function HomeFilm() {
  const ref = useRef<HTMLUListElement>(null);

  useEffect(() => {
    const film = ref.current;
    if (!film || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let last = 0;
    const stop = onSkyFrame((scrollY, viewH) => {
      const y = Math.min(Math.max(0, scrollY), viewH);
      if (y === last) return;
      last = y;
      film.scrollLeft = y * PULL;
    });
    const letGo = () => {
      stop();
      film.dataset.held = "true";
    };
    // Sideways only: a wheel or finger moving down the page is not a swipe.
    const onWheel = (e: WheelEvent) => Math.abs(e.deltaX) > Math.abs(e.deltaY) && letGo();
    const start = { x: 0, y: 0 };
    const onDown = (e: TouchEvent) => {
      start.x = e.touches[0].clientX;
      start.y = e.touches[0].clientY;
    };
    const onMove = (e: TouchEvent) => {
      const { clientX, clientY } = e.touches[0];
      if (Math.abs(clientX - start.x) > Math.abs(clientY - start.y)) letGo();
    };
    film.addEventListener("wheel", onWheel, { passive: true });
    film.addEventListener("touchstart", onDown, { passive: true });
    film.addEventListener("touchmove", onMove, { passive: true });
    film.addEventListener("keydown", letGo);
    return () => {
      stop();
      film.removeEventListener("wheel", onWheel);
      film.removeEventListener("touchstart", onDown);
      film.removeEventListener("touchmove", onMove);
      film.removeEventListener("keydown", letGo);
    };
  }, []);

  if (!FRAMES.length) return null;
  return (
    <div className="home-film">
      <ul ref={ref} tabIndex={0} aria-label={HOME_GALLERY.photos.replace("|", "")} className="home-film-frames">
        {FRAMES.map(({ photo, focus }, i) => (
          <li key={photo.id} className="home-film-frame">
            {/* eslint-disable-next-line @next/next/no-img-element -- already sized WebP on our CDN */}
            <img
              src={demoDayPhotoUrl(photo.id)}
              srcSet={`${demoDayPhotoUrl(photo.id, "small")} ${Math.round(photo.width / 2)}w, ${demoDayPhotoUrl(photo.id)} ${photo.width}w`}
              sizes="(min-width: 1024px) 720px, 560px"
              width={photo.width}
              height={photo.height}
              alt={photo.alt}
              loading={i < EAGER ? "eager" : "lazy"}
              fetchPriority={i === 0 ? "high" : undefined}
              decoding="async"
              style={{ "--focus": focus } as CSSProperties}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}
