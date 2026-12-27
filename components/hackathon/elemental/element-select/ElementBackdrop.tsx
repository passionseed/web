"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";

import { ELEMENT_CHAPTERS, type ElementKey } from "../media";
import styles from "./element-select.module.css";

/**
 * The element's own film behind everything: the landing page's clip of its
 * valley going wrong, looping. Only elements already looked at are loaded;
 * the one in focus plays and the rest pause, and they crossfade. With
 * reduced motion, the clip's last frame stands still instead.
 */
export function ElementBackdrop({ focus, still }: { focus: ElementKey; still: boolean }) {
  const videos = useRef<Partial<Record<ElementKey, HTMLVideoElement | null>>>({});
  const [seen, setSeen] = useState<readonly ElementKey[]>([focus]);
  if (!seen.includes(focus)) setSeen([...seen, focus]);

  useEffect(() => {
    for (const key of seen) {
      const video = videos.current[key];
      if (!video) continue;
      if (key === focus && !still) void video.play().catch(() => {});
      else video.pause();
    }
  }, [focus, still, seen]);

  return (
    <div aria-hidden="true" className="absolute inset-0">
      {ELEMENT_CHAPTERS.filter((c) => seen.includes(c.key)).map((c) => {
        const on = `${styles.video} ${c.key === focus ? styles.videoOn : ""}`;
        return still ? (
          <Image key={c.key} src={c.after} alt="" fill sizes="100vw" className={on} />
        ) : (
          <video
            key={c.key}
            ref={(el) => {
              videos.current[c.key] = el;
            }}
            className={on}
            src={c.video}
            poster={c.before}
            muted
            loop
            playsInline
            preload="auto"
          />
        );
      })}
      <div className={styles.scrim} />
    </div>
  );
}
