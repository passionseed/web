"use client";

import { useEffect, useRef } from "react";

import styles from "./theme.module.css";

/**
 * The planet, drawn in a layer pinned to the screen, so it can be far bigger than the page.
 * On scroll the camera moves down and to the left along the planet's edge: the rocket, its beam and
 * the planet slide right by --drift pixels for every pixel scrolled, while the words scroll as usual.
 * This places the planet's centre under the rocket (--gap + --planet away, across the flight line)
 * every frame. Readers who ask for less motion get no sideways move.
 */
export function SceneBackdrop() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const view = ref.current;
    const page = view?.closest("main");
    const anchor = page?.querySelector<HTMLElement>("[data-scene-anchor]");
    if (!view || !page || !anchor) return;

    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;

    const place = () => {
      frame = 0;
      const css = getComputedStyle(page);
      const num = (name: string) => parseFloat(css.getPropertyValue(name)) || 0;
      const vmin = Math.min(window.innerWidth, window.innerHeight) / 100;

      const scrolled = Math.max(0, -page.getBoundingClientRect().top);
      const drift = still.matches ? 0 : num("--drift");
      page.style.setProperty("--shift", `${(scrolled * drift).toFixed(1)}px`);

      const tail = anchor.getBoundingClientRect();
      const box = view.getBoundingClientRect();
      const reach = (num("--gap") + num("--planet")) * vmin;
      const tilt = (num("--tilt") * Math.PI) / 180;
      view.style.setProperty("--cx", `${(tail.left - box.left + reach * Math.sin(tilt)).toFixed(1)}px`);
      view.style.setProperty("--cy", `${(tail.top - box.top + reach * Math.cos(tilt)).toFixed(1)}px`);
      view.dataset.placed = "";
    };
    const queue = () => {
      if (!frame) frame = window.requestAnimationFrame(place);
    };

    place();
    document.fonts?.ready.then(queue).catch(() => {});
    const watch = new ResizeObserver(queue);
    watch.observe(page);
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", queue);
    still.addEventListener("change", queue);
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      watch.disconnect();
      window.removeEventListener("scroll", queue);
      window.removeEventListener("resize", queue);
      still.removeEventListener("change", queue);
    };
  }, []);

  return (
    <div className={styles.backdrop} aria-hidden="true">
      <div ref={ref} className={styles.planet} />
    </div>
  );
}
