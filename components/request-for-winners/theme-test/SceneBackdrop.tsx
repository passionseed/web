"use client";

import { useEffect, useRef } from "react";

import styles from "./theme.module.css";

/**
 * The planet, drawn once as part of the page so it scrolls with the page itself.
 *
 * It used to be repainted from a scroll listener on every frame. Phones scroll on another thread
 * than the one scripts run on, so the planet fell behind the rest of the page. Now a script only
 * measures: it places the planet under the rocket (--gap + --planet away, across the flight line)
 * when the page loads or changes size, and never runs while scrolling.
 *
 * The camera's move down and to the left is a CSS scroll-driven animation (see `sceneDrift` in
 * theme.module.css): the planet and the rocket slide right by --drift pixels for every pixel
 * scrolled, in step with the scroll. Browsers without scroll-driven animations, and readers who ask
 * for less motion, get a straight scroll.
 */
export function SceneBackdrop() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const planet = ref.current;
    const page = planet?.closest("main");
    const anchor = page?.querySelector<HTMLElement>("[data-scene-anchor]");
    const copy = anchor?.offsetParent as HTMLElement | null;
    if (!planet || !page || !anchor || !copy) return;

    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    const drifts = typeof CSS !== "undefined" && CSS.supports("animation-timeline: scroll()");
    let frame = 0;

    const place = () => {
      frame = 0;
      const css = getComputedStyle(page);
      const num = (name: string) => parseFloat(css.getPropertyValue(name)) || 0;
      const vmin = Math.min(window.innerWidth, window.innerHeight) / 100;

      // The rocket's tail in page coordinates, read from layout so the scroll animation on it doesn't count.
      const pageBox = page.getBoundingClientRect();
      const copyBox = copy.getBoundingClientRect();
      const tailX = copyBox.left - pageBox.left + anchor.offsetLeft;
      const tailY = copyBox.top - pageBox.top + anchor.offsetTop;

      const tilt = (num("--tilt") * Math.PI) / 180;
      const reach = (num("--gap") + num("--planet")) * vmin;
      const centreX = tailX + reach * Math.sin(tilt);
      const centreY = tailY + reach * Math.cos(tilt);
      // Past this radius the sky has gone clear (the last stop of the planet's gradient).
      const extent = (num("--planet") + 142) * vmin;

      // The scroll animation runs over the whole scroll, so the whole slide is drift x that distance.
      const scrollMax = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      const drift = drifts && !still.matches ? num("--drift") : 0;
      // The layer only needs to reach as far down as the planet does, and as far left as it slides by then.
      const height = Math.min(page.offsetHeight, Math.ceil(centreY + extent));
      const slide = Math.ceil(drift * Math.min(scrollMax, height));

      page.style.setProperty("--travel", `${(drift * scrollMax).toFixed(1)}px`);
      planet.style.left = `${-slide}px`;
      planet.style.width = `${page.clientWidth + slide}px`;
      planet.style.height = `${height}px`;
      planet.style.setProperty("--cx", `${(centreX + slide).toFixed(1)}px`);
      planet.style.setProperty("--cy", `${centreY.toFixed(1)}px`);
    };
    const queue = () => {
      if (!frame) frame = window.requestAnimationFrame(place);
    };

    place();
    document.fonts?.ready.then(queue).catch(() => {});
    const watch = new ResizeObserver(queue);
    watch.observe(page);
    watch.observe(copy);
    window.addEventListener("resize", queue);
    still.addEventListener("change", queue);
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      watch.disconnect();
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
