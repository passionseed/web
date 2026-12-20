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
    const seen = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        // The finale counts from the moment it comes up until the end of the page.
        const past = entry.target.hasAttribute("data-way-in-last") && entry.boundingClientRect.top < 0;
        if (entry.isIntersecting || past) showing.add(entry.target);
        else showing.delete(entry.target);
      }
      const shown = showing.size === 0;
      bar.toggleAttribute("data-shown", shown);
      bar.inert = !shown;
    });
    page.querySelectorAll("[data-way-in]").forEach((el) => seen.observe(el));
    return () => seen.disconnect();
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
