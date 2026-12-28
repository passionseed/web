"use client";

import Link from "next/link";
import { useState, type ComponentProps } from "react";

/**
 * A link that loads its page early only once someone reaches for it: a mouse
 * over it, a finger on it, or keyboard focus. A plain `Link` loads every page
 * linked on the screen, two billed requests each, so use this for menus,
 * footers and lists. Keep `Link` for the one button most visitors press.
 */
export function IntentLink({ onMouseEnter, onTouchStart, onFocus, ...rest }: Omit<ComponentProps<typeof Link>, "prefetch">) {
  const [reached, setReached] = useState(false);
  return (
    <Link
      {...rest}
      prefetch={reached ? null : false}
      onMouseEnter={(e) => {
        setReached(true);
        onMouseEnter?.(e);
      }}
      onTouchStart={(e) => {
        setReached(true);
        onTouchStart?.(e);
      }}
      onFocus={(e) => {
        setReached(true);
        onFocus?.(e);
      }}
    />
  );
}
