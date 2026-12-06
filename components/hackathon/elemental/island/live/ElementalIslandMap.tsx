"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type KeyboardEvent } from "react";

import { LiveBoundary } from "@/components/shift/island/live/IslandLive";
import { nextPlotIndex, useMouseDragPan } from "@/components/shift/island/live/pan";
import { useReducedMotion } from "@/components/shift/island/useReducedMotion";
import { ELEMENT_LABELS } from "@/lib/elemental/core/elements";
import type { Orientation } from "@/lib/elemental/island/layout";
import type { ElementalPublicIsland } from "@/lib/supabase/elemental";

import { ISLAND_COPY } from "../copy";
import styles from "../island.module.css";
import { PICTURE_SIZE, liveVersion, plotHotspots, plotSheet, viewerPlot, type IslandViewer } from "../model";
import { PlotSheet } from "./PlotSheet";

/** The canvas code (SHIFT's engine and the Elemental country) loads only in the browser, after the PNG's first paint. */
const ElementalIslandCanvas = dynamic(() => import("./ElementalIslandCanvas"), { ssr: false });

/**
 * The island on /hackathon/island: the server's PNG first (and whenever the
 * canvas cannot run), the living island fading in over it, and a DOM button
 * over every plot (percent boxes, so they hold at any zoom; one tab stop,
 * arrow keys move between plots) that opens its sheet. The box scrolls
 * natively (pan, pinch zoom); a mouse drags it. A signed-in student's own
 * plot gets a white frame, is scrolled into view, and its sheet shows the
 * empty columns and the team board button. ?screen=1 shows the island alone,
 * landscape, with no buttons.
 */
export interface ElementalIslandMapProps {
  island: ElementalPublicIsland;
  screen: boolean;
  viewer: IslandViewer | null;
  src: { landscape: string; portrait: string };
  alt: string;
}

const WIDE = "(min-width: 768px)";

function subscribeWide(onChange: () => void): () => void {
  if (typeof window.matchMedia !== "function") return () => {};
  const media = window.matchMedia(WIDE);
  media.addEventListener?.("change", onChange);
  return () => media.removeEventListener?.("change", onChange);
}

/** The layout the picture shows (its <source> media): null on the server and before hydration. */
function useOrientation(screen: boolean): Orientation | null {
  return useSyncExternalStore(
    subscribeWide,
    () => (screen || (typeof window.matchMedia === "function" && window.matchMedia(WIDE).matches) ? "landscape" : "portrait"),
    () => null
  );
}

export function ElementalIslandMap({ island, screen, viewer, src, alt }: ElementalIslandMapProps) {
  const world = useRef<HTMLDivElement>(null);
  useMouseDragPan(world);
  const reduced = useReducedMotion();
  const orientation = useOrientation(screen);
  const [zoom, setZoom] = useState<"close" | "whole">("close");
  const [liveReady, setLiveReady] = useState(false);
  const [liveFailed, setLiveFailed] = useState(false);
  const [openSlot, setOpenSlot] = useState<number | null>(null);
  const [activeSlot, setActiveSlot] = useState<number | null>(null);

  const interactive = !screen;
  const mine = viewerPlot(island.plots, viewer);
  const version = liveVersion(island.plots, island.health);
  const hotspots = useMemo(() => (orientation ? plotHotspots(island.plots, orientation) : []), [island.plots, orientation]);
  const live = liveReady && !liveFailed;
  const onReady = useCallback(() => setLiveReady(true), []);
  const onFail = useCallback(() => setLiveFailed(true), []);
  const closeSheet = useCallback(() => setOpenSlot(null), []);

  // The student's own plot, in the middle of the box once the layout is known (the box only; the page stays put).
  useEffect(() => {
    const box = world.current;
    if (!box || !mine || !orientation) return;
    const button = box.querySelector<HTMLElement>(`[data-slot="${mine.slot}"]`);
    if (!button) return;
    const b = box.getBoundingClientRect();
    const r = button.getBoundingClientRect();
    box.scrollLeft += r.left + r.width / 2 - (b.left + b.width / 2);
    box.scrollTop += r.top + r.height / 2 - (b.top + b.height / 2);
  }, [mine, orientation, zoom]);

  const tabSlot = hotspots.some((h) => h.slot === activeSlot) ? activeSlot : (mine?.slot ?? hotspots[0]?.slot ?? null);
  const byslot = useMemo(() => new Map(island.plots.map((p) => [p.slot, p])), [island.plots]);
  const open = openSlot != null ? byslot.get(openSlot) : undefined;

  function onPlotKey(event: KeyboardEvent<HTMLDivElement>) {
    const index = hotspots.findIndex((h) => h.slot === tabSlot);
    const next = index < 0 ? null : nextPlotIndex(event.key, index, hotspots.length);
    if (next == null) return;
    event.preventDefault();
    const slot = hotspots[next].slot;
    setActiveSlot(slot);
    event.currentTarget.querySelector<HTMLButtonElement>(`[data-slot="${slot}"]`)?.focus();
  }

  const size = screen ? PICTURE_SIZE.landscape : PICTURE_SIZE.portrait;

  return (
    <>
      {interactive && mine ? (
        <div className={styles.mineBar}>
          <p>{ISLAND_COPY.mineLine}</p>
          <button type="button" className={styles.quietButton} onClick={() => setOpenSlot(mine.slot)}>
            {ISLAND_COPY.openMine}
          </button>
        </div>
      ) : null}
      {interactive ? (
        <div className={styles.zoomBar}>
          <button type="button" className={styles.quietButton} aria-pressed={zoom === "whole"} onClick={() => setZoom((z) => (z === "close" ? "whole" : "close"))}>
            {zoom === "close" ? ISLAND_COPY.zoomWhole : ISLAND_COPY.zoomClose}
          </button>
        </div>
      ) : null}
      <div ref={world} className={styles.world} data-zoom={interactive ? zoom : "whole"} data-live={live ? "true" : undefined}>
        <div className={styles.islandBox}>
          <picture className={styles.picture} data-testid="island-picture" data-hidden={live ? "true" : undefined}>
            {screen ? null : <source media={WIDE} srcSet={src.landscape} width={PICTURE_SIZE.landscape.width} height={PICTURE_SIZE.landscape.height} />}
            {/* A plain img: a pixel PNG drawn per request, upscaled nearest-neighbour, never resized. */}
            <img
              src={screen ? src.landscape : src.portrait}
              alt={alt}
              width={size.width}
              height={size.height}
              decoding="async"
              draggable={false}
              aria-hidden={live ? true : undefined}
            />
          </picture>
          {orientation && !liveFailed ? (
            <div className={styles.canvasBox} data-ready={live ? "true" : undefined}>
              <LiveBoundary onFail={onFail}>
                <ElementalIslandCanvas
                  plots={island.plots}
                  health={island.health}
                  orientation={orientation}
                  version={version}
                  paused={open != null}
                  still={reduced}
                  scroller={world}
                  className={styles.canvas}
                  onReady={onReady}
                  onFail={onFail}
                />
              </LiveBoundary>
            </div>
          ) : null}
          {live ? <span role="img" aria-label={alt} className={styles.liveLabel} /> : null}
          {interactive && hotspots.length > 0 ? (
            <div role="group" aria-label={ISLAND_COPY.plotsGroup} className={styles.hotspots} onKeyDown={onPlotKey}>
              {hotspots.map((h) => {
                const plot = byslot.get(h.slot);
                if (!plot) return null;
                const sheet = plotSheet(plot);
                const isMine = mine?.slot === h.slot;
                const name = ISLAND_COPY.plotButton(sheet.name, ELEMENT_LABELS[plot.element].th, sheet.stage);
                return (
                  <button
                    key={h.slot}
                    type="button"
                    className={styles.hotspot}
                    data-slot={h.slot}
                    data-mine={isMine ? "true" : undefined}
                    tabIndex={h.slot === tabSlot ? 0 : -1}
                    onFocus={() => setActiveSlot(h.slot)}
                    style={{ left: `${h.x + h.w / 2}%`, top: `${h.y + h.h / 2}%`, ["--w" as string]: `${h.w}%`, ["--h" as string]: `${h.h}%` }}
                    aria-label={isMine ? `${name} ${ISLAND_COPY.mine}` : name}
                    aria-haspopup="dialog"
                    onClick={() => setOpenSlot(h.slot)}
                  >
                    {isMine ? (
                      <span className={styles.mineTag} aria-hidden="true">
                        {ISLAND_COPY.mine}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          ) : null}
        </div>
      </div>
      {open ? <PlotSheet sheet={plotSheet(open)} mine={mine && mine.slot === open.slot ? { boardHref: viewer?.boardHref ?? null } : null} onClose={closeSheet} /> : null}
    </>
  );
}
