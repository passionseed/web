import type { ReactNode } from "react";

import { Grain, OrbitSky, Speckle } from "@/components/shift/poster/riso";

/**
 * Web building blocks for the SHIFT flow pages that still wear the riso
 * print (join, SeedStack, the island's parent page).
 */

const THAI = /[\u0E00-\u0E7F]/;

/** Wide mono tracking wrecks Thai, so labels only go mono when they are Latin. */
export function labelClass(text: string) {
  return THAI.test(text)
    ? "text-sm font-semibold"
    : "font-mono text-[11px] font-bold uppercase tracking-[0.28em]";
}

/** Ink grain across the whole page, pinned to the viewport. */
export function RisoPageTexture() {
  return (
    <div className="pointer-events-none fixed inset-0 z-[15]" aria-hidden="true">
      <Grain opacity={0.22} />
      <Speckle opacity={0.05} />
    </div>
  );
}

/**
 * A short strip of the /shift sky for flow pages (join, SeedStack, guide):
 * the same OrbitSky plates and burning horizon, cut to a band. Text never
 * sits on the sky; children start on the black planet below the rim, so
 * contrast is the page's, not the gradient's.
 */
export function RisoBand({
  children,
  horizon = "clamp(132px, 22svh, 220px)",
}: {
  children: ReactNode;
  horizon?: string;
}) {
  return (
    <header className="relative overflow-hidden">
      <OrbitSky horizon={horizon} speckle={0} />
      <div className="relative" style={{ paddingTop: `calc(${horizon} + 28px)` }}>
        {children}
      </div>
    </header>
  );
}
