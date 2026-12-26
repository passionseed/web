"use client";

import { useEffect } from "react";

/** A new screen starts at its top, not wherever the last one was scrolled to. */
export function useTop(screen: string) {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [screen]);
}
