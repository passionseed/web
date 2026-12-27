"use client";

import { motionValue, type MotionValue } from "framer-motion";
import { useEffect, useState, type RefObject } from "react";

/** 1 while the element is on screen, else 0: lets a P'Seed's clock stop when nobody sees it. */
export function useOnScreenValue(ref: RefObject<HTMLElement | null>): MotionValue<number> {
  const [value] = useState(() => motionValue(0));
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([entry]) => value.set(entry.isIntersecting ? 1 : 0));
    io.observe(el);
    return () => io.disconnect();
  }, [ref, value]);
  return value;
}
