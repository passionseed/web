"use client";

import { useEffect, useRef } from "react";

import { APPLY_LABEL } from "../parts";
import { RFW, priceLine } from "../facts";

import { COPY } from "./copy";
import styles from "./theme.module.css";

/**
 * The way in, kept at the bottom of a phone screen once the hero's buttons have scrolled away (Big,
 * 2026-12-20: the pay action is always reachable). It steps aside wherever the page already shows a
 * way in (every element marked `data-way-in`) and for good once the finale is reached, so it never
 * sits on top of the footer. Only an IntersectionObserver: nothing runs while the page scrolls.
 * On /request-for-winners the free way leads, so the bar does too.
 */
export function StickyPay({ winnersFirst }: { winnersFirst: boolean }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const bar = ref.current;
    const page = bar?.closest("main");
    if (!bar || !page || typeof IntersectionObserver === "undefined") return;
    const showing = new Set<Element>();
    const update = (entries: IntersectionObserverEntry[]) => {
      for (const entry of entries) {
        if (entry.isIntersecting) showing.add(entry.target);
        else showing.delete(entry.target);
      }
      const shown = showing.size === 0;
      bar.toggleAttribute("data-shown", shown);
      bar.inert = !shown;
    };
    // A way in on screen hides the bar while it is there.
    const onScreen = new IntersectionObserver(update);
    page.querySelectorAll("[data-way-in]:not([data-way-in-last])").forEach((el) => onScreen.observe(el));
    // The finale's way in hides it from the moment it comes up to the end of the page: the root reaches
    // far above the screen, so the state holds even after a fling jumps past the finale.
    const fromFinale = new IntersectionObserver(update, { rootMargin: "100000px 0px 0px 0px" });
    page.querySelectorAll("[data-way-in-last]").forEach((el) => fromFinale.observe(el));
    return () => {
      onScreen.disconnect();
      fromFinale.disconnect();
    };
  }, []);

  const price = priceLine(RFW.priceBaht);
  return (
    <div ref={ref} className={styles.stickyPay} inert>
      {winnersFirst ? (
        <a href="#winners" data-rfw-cta="sticky_winners" className={styles.mainButton}>
          {COPY.winnersHook}
        </a>
      ) : (
        <>
          {price && (
            <p>
              <strong>{price}</strong> ตลอด {RFW.weeks} สัปดาห์
            </p>
          )}
          <a href="#pay" data-rfw-cta="sticky" className={styles.mainButton}>
            {APPLY_LABEL}
          </a>
        </>
      )}
    </div>
  );
}
