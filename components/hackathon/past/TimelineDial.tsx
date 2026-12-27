"use client";

import { useEffect, useRef, useState } from "react";

import { onSkyFrame, requestSkyFrame } from "@/components/shift/high/map/frame";
import { Creature } from "./Creature";
import styles from "./healthcare.module.css";
import { HEALTHCARE_TIMELINE as ITEMS } from "./timeline";

/** Degrees between two numbers on the ring. */
const STEP = 30;
const LAST = ITEMS.length - 1;

/** Rests on each step and turns quickly between them, so a number is rarely caught halfway. */
function settle(raw: number) {
  const step = Math.min(LAST, Math.floor(raw));
  const t = raw - step;
  return step + t * t * t * (t * (6 * t - 15) + 10);
}

/**
 * The event's seven steps on a ring that turns as the page scrolls. Screen readers, and people who
 * ask for less motion, get the same steps as a plain list.
 */
export function TimelineDial({ title }: { title: string }) {
  const section = useRef<HTMLElement>(null);
  const numbers = useRef<(HTMLSpanElement | null)[]>([]);
  const [active, setActive] = useState(0);

  useEffect(() => {
    const el = section.current;
    if (!el) return;
    let top = 0;
    let length = 1;
    let shown = -1;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      top = rect.top + window.scrollY;
      length = Math.max(1, rect.height - window.innerHeight);
      requestSkyFrame();
    };
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    watch.observe(document.documentElement);

    const stop = onSkyFrame((scrollY) => {
      const raw = Math.min(1, Math.max(0, (scrollY - top) / length)) * LAST;
      const target = settle(raw);
      if (target === shown) return;
      shown = target;
      numbers.current.forEach((number, i) => {
        if (!number) return;
        const away = Math.abs(target - i);
        const turn = (target - i) * STEP;
        number.style.transform = `rotate(${turn}deg) translateX(calc(var(--ring) * -1)) rotate(${-turn}deg) translate(-50%, -50%) scale(${Math.max(0.42, 1 - away * 0.58)})`;
        number.style.opacity = String(Math.max(0, Math.min(1, 1 - away * 0.6)));
      });
      setActive(Math.round(target));
    });
    return () => {
      watch.disconnect();
      stop();
    };
  }, []);

  const item = ITEMS[active];
  return (
    <section ref={section} className={styles.dialSection} style={{ "--steps": LAST } as React.CSSProperties}>
      <div className={styles.dialScreen}>
        <h2 className={styles.h2}>{title}</h2>
        <div className={styles.dial} aria-hidden="true" lang="en">
          <span className={styles.ring} />
          <Creature animal="sea-angel" className={styles.dialAngel} depth={0} />
          {ITEMS.map((step, i) => (
            <span
              key={step.num}
              ref={(el) => {
                numbers.current[i] = el;
              }}
              className={styles.dialNumber}
              style={{ opacity: i === 0 ? 1 : 0 }}
            >
              {i + 1}
            </span>
          ))}
          <div key={item.num} className={styles.dialText}>
            <p className={styles.dialDate}>{item.date}</p>
            <p className={styles.dialTitle}>{item.title}</p>
            <p>{item.desc}</p>
          </div>
        </div>
        <ol className={styles.dialList} lang="en">
          {ITEMS.map((step) => (
            <li key={step.num}>
              <span className={styles.dialDate}>{step.date}</span>
              <strong>{step.title}</strong>
              <span>{step.desc}</span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
