"use client";

import { useEffect, useRef, useState } from "react";

import styles from "./healthcare.module.css";

/**
 * The event's Instagram reel. Instagram's player is heavy enough to stall a fast scroll in Safari,
 * so it loads only when the reader stops near it, not when they fly past.
 */
export function StoryFilm({ title }: { title: string }) {
  const frame = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);

  useEffect(() => {
    if (!frame.current) return;
    let stay = 0;
    const seen = new IntersectionObserver(
      ([entry]) => {
        window.clearTimeout(stay);
        if (!entry.isIntersecting) return;
        stay = window.setTimeout(() => {
          setNear(true);
          seen.disconnect();
        }, 300);
      },
      { rootMargin: "20%" },
    );
    seen.observe(frame.current);
    return () => {
      window.clearTimeout(stay);
      seen.disconnect();
    };
  }, []);

  return (
    <div ref={frame} className={styles.video}>
      {near && (
        <iframe
          src="https://www.instagram.com/reel/DV99mPwCV-D/embed/"
          title={title}
          allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"
        />
      )}
    </div>
  );
}
