"use client";

import { Pause, Play } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties } from "react";

import { DEMO_DAY_PHOTOS, demoDayPhotoUrl } from "@/components/hackathon/elemental/gallery/demo-day-photos";
import { HOME_GALLERY } from "@/lib/content/home";
import { HOME_FILM } from "@/lib/content/home-winners";
import { steerFilm } from "./film-drift";

/** Frames already wound past when the page opens. home.css starts the drift after the same number. */
const WOUND = 3;
/** Frames on screen while the film winds in: these must not wait to load. */
const EAGER = WOUND + 2;

/**
 * How wide a frame shows, matching --frame-w in home.css. Phones get
 * min(78vw, 420px); saying 560px made them fetch the 1800 px file.
 */
const FRAME_SIZES = "(min-width: 1024px) 720px, min(78vw, 420px)";

/** The film in its own order, minus any photo taken off the gallery page, starting on its first photo. */
const PHOTOS = HOME_FILM.flatMap(({ id, focus }) => DEMO_DAY_PHOTOS.filter((p) => p.id === id).map((photo) => ({ photo, focus })));
const FRAMES = [...PHOTOS.slice(-WOUND), ...PHOTOS.slice(0, -WOUND)];

/**
 * Demo Day on one big strip of film, the first thing on the page. It winds in,
 * then keeps drifting by itself; a swipe moves it and it drifts on after. With
 * reduced motion it stands still and scrolls sideways like any list.
 */
export function HomeFilm() {
  const strip = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const steer = useRef<ReturnType<typeof steerFilm>>(null);
  const [paused, setPaused] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!strip.current || !track.current) return;
    const start = () => {
      steer.current?.stop();
      steer.current = strip.current && track.current && steerFilm(strip.current, track.current);
      setPaused(false);
    };
    start();
    // Turning reduced motion on or off removes the drift or starts a new one.
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    still.addEventListener("change", start);
    // The drift brings in photos no scroll would ever load, so fetch them once the page is up.
    const load = () => setLoaded(true);
    if (document.readyState === "complete") load();
    else window.addEventListener("load", load, { once: true });
    return () => {
      steer.current?.stop();
      still.removeEventListener("change", start);
      window.removeEventListener("load", load);
    };
  }, []);

  const toggle = () => {
    steer.current?.setPaused(!paused);
    setPaused(!paused);
  };

  if (!FRAMES.length) return null;
  const roll = (copy: boolean) => (
    <ul className="home-film-roll" aria-hidden={copy || undefined}>
      {FRAMES.map(({ photo, focus }, i) => (
        <li key={photo.id}>
          {/* eslint-disable-next-line @next/next/no-img-element -- already sized WebP on our CDN */}
          <img
            src={demoDayPhotoUrl(photo.id)}
            srcSet={`${demoDayPhotoUrl(photo.id, "small")} ${Math.round(photo.width / 2)}w, ${demoDayPhotoUrl(photo.id)} ${photo.width}w`}
            sizes={FRAME_SIZES}
            width={photo.width}
            height={photo.height}
            alt={copy ? "" : photo.alt}
            loading={loaded || (!copy && i < EAGER) ? "eager" : "lazy"}
            fetchPriority={!copy && i === WOUND ? "high" : undefined}
            decoding="async"
            draggable={false}
            style={{ "--focus": focus } as CSSProperties}
          />
        </li>
      ))}
    </ul>
  );

  return (
    <div className="home-film">
      <div ref={strip} tabIndex={0} role="group" aria-label={HOME_GALLERY.photos.replace("|", "")} className="home-film-strip">
        <div ref={track} className="home-film-track">
          {roll(false)}
          {roll(true)}
        </div>
      </div>
      <button type="button" className="home-film-pause" aria-label={HOME_GALLERY.pause} aria-pressed={paused} onClick={toggle}>
        {paused ? <Play aria-hidden /> : <Pause aria-hidden />}
      </button>
    </div>
  );
}
