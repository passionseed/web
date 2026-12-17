"use client";

import dynamic from "next/dynamic";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from "react";

import { ELEMENT_COLOURS } from "@/bot/assets/elemental/sprites";
import { LiveBoundary } from "@/components/shift/island/live/IslandLive";
import { nextPlotIndex, useMouseDragPan } from "@/components/shift/island/live/pan";
import { NO_INSETS, useScreenBox } from "@/components/shift/island/live/useScreenBox";
import { useReducedMotion } from "@/components/shift/island/useReducedMotion";
import { ELEMENT_LABELS } from "@/lib/elemental/core/elements";
import { NAME_FONT } from "@/lib/elemental/island/names";
import type { Orientation } from "@/lib/elemental/island/layout";
import type { Rect } from "@/lib/shift-island/live/geometry";
import { scrollToCentre, type Insets, type WorldLayout } from "@/lib/shift-island/live/world";
import type { ElementalPublicIsland } from "@/lib/supabase/elemental";

import { ISLAND_COPY } from "../copy";
import styles from "../island.module.css";
import { PICTURE_SIZE, elementLevels, liveVersion, plazaBox, plazaPoint, plotHotspots, plotSheet, viewerPlot, type IslandViewer } from "../model";
import { HUD_ROOM, HUD_ROOM_MINE, SCREEN_RANKING_W, SCREEN_ROOM, SCREEN_ROOM_RANKED, canZoom, immersiveLayout, viewCentre } from "./layout";
import { islandNames } from "./nameFont";
import { PlotSheet } from "./PlotSheet";
import { SheetFrame } from "./SheetFrame";

/** The canvas's team names (ElementalIslandCanvas LiveLabel), drawn here as text. */
type LiveLabel = { slot: number; text: string; rect: { x: number; y: number; w: number; h: number } };

/**
 * The biggest a team name gets, CSS px: close up on a desktop (2.5x) the
 * picture's 11 px names would be 28 px; the label shrinks round its middle.
 */
const LABEL_MAX_PX = 15;

/** The canvas code (SHIFT's engine and the Elemental country) loads only in the browser, after the PNG's first paint. */
const ElementalIslandCanvas = dynamic(() => import("./ElementalIslandCanvas"), { ssr: false });

/**
 * The island on /hackathon/island, edge to edge like SHIFT High Island's
 * world: a fixed, full-screen box that pans by native scroll and pinch (a
 * mouse drags it), the server's PNG first (and whenever the canvas cannot
 * run), the living island fading in over it and drawing the sea out to every
 * edge (the canvas crop), and a DOM button over every plot (percent boxes, so
 * they hold at any zoom; one tab stop, arrow keys move between plots).
 *
 * Over it float the title card (top left; the explanation folds away once
 * the island is touched; its title row holds the whole island / close up
 * toggle when they differ), and the control bar (bottom): the plot list
 * (with the five element levels), the ranking, the lessons and the event
 * board, each opening a sheet. The plaza in the middle opens the event board. A signed-in student's own plot gets a white
 * frame, is scrolled into the middle, and its sheet shows the empty columns
 * and the team board button. ?screen=1 shows the landscape island alone with
 * the level strip and the refresh note: no buttons.
 */
export interface ElementalIslandMapProps {
  island: ElementalPublicIsland;
  screen: boolean;
  viewer: IslandViewer | null;
  src: { landscape: string; portrait: string };
  alt: string;
  /** The five element level bars (server-rendered), atop the plot-list sheet, or as a strip on the screen. */
  levels: ReactNode;
  /** The plot list (server-rendered), shown in a sheet under the level bars. */
  legend: ReactNode;
  /** The lessons (server-rendered), a sheet; null hides its button. */
  learn?: ReactNode;
  /** The event board (server-rendered), a sheet opened from its button and the plaza; null hides both. */
  board?: ReactNode;
  /** The ranking (HAC-118, server-rendered): a sheet, or a panel beside the island on the screen; null hides it. */
  ranking?: ReactNode;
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

const px = (r: Rect): CSSProperties => ({ left: r.x, top: r.y, width: r.w, height: r.h });

type Panel = "legend" | "ranking" | "learn" | "board";

const PANEL_HEADING: Record<Panel, string> = { legend: "island-legend", ranking: "island-ranking", learn: "island-learn", board: "island-board" };

export function ElementalIslandMap({ island, screen, viewer, src, alt, levels, legend, ranking = null, learn = null, board = null }: ElementalIslandMapProps) {
  const world = useRef<HTMLDivElement>(null);
  const probe = useRef<HTMLDivElement>(null);
  useMouseDragPan(world);
  const box = useScreenBox(world, probe);
  const reduced = useReducedMotion();
  const orientation = useOrientation(screen);
  const [zoomChoice, setZoomChoice] = useState<"close" | "whole" | null>(null);
  const [liveReady, setLiveReady] = useState(false);
  const [liveFailed, setLiveFailed] = useState(false);
  const [openSlot, setOpenSlot] = useState<number | null>(null);
  const [panel, setPanel] = useState<Panel | null>(null);
  const [activeSlot, setActiveSlot] = useState<number | null>(null);
  // null: the default (open close up, folded over the whole island, where it would cover plots).
  const [ledeChoice, setLedeChoice] = useState<boolean | null>(null);

  const interactive = !screen;
  const mine = viewerPlot(island.plots, viewer);
  const version = liveVersion(island.plots, island.health);
  const hotspots = useMemo(() => (orientation ? plotHotspots(island.plots, orientation) : []), [island.plots, orientation]);
  const live = liveReady && !liveFailed;
  const onReady = useCallback(() => setLiveReady(true), []);
  const onFail = useCallback(() => setLiveFailed(true), []);
  const [names, setNames] = useState<LiveLabel[]>([]);
  const onLabels = useCallback((labels: LiveLabel[]) => setNames(labels), []);

  const scene = PICTURE_SIZE[orientation ?? "portrait"];
  const room = screen ? (ranking ? SCREEN_ROOM_RANKED : SCREEN_ROOM) : mine ? HUD_ROOM_MINE : HUD_ROOM;
  const measure = box && orientation ? { viewW: box.w, viewH: box.h, dpr: box.dpr, sceneW: scene.width, sceneH: scene.height, safe: box.safe, room } : null;
  // Every screen opens close up, on the student's plot or the plaza: a place to stand in, not a map.
  const zoom = screen ? "whole" : (zoomChoice ?? "close");
  // Name tags only close up (and on the shared screen): over the whole island 133 tags read as a spreadsheet; flags stay, a tap opens the plot.
  const labels = screen || zoom !== "whole";
  const plaza = useMemo(() => (orientation ? plazaPoint(orientation) : { x: 50, y: 50 }), [orientation]);
  const plazaSpot = useMemo(() => (orientation ? plazaBox(orientation) : null), [orientation]);
  const ledeOpen = ledeChoice ?? zoom !== "whole";
  const layout = measure ? immersiveLayout({ ...measure, whole: zoom === "whole" }) : null;
  // Before the screen is measured (and in jsdom) a phone still gets the toggle; a landscape screen only when it helps.
  const showZoom = interactive && (measure ? canZoom({ ...measure, whole: false }) : orientation !== "landscape");

  // Open on the student's plot (or the plaza). Afterwards a resize or a zoom change keeps the point
  // that was in the middle of the view, so a desktop crossing a scale step never jumps back.
  const placed = useRef<{ anchor: string; layout: WorldLayout; view: { w: number; h: number }; safe: Insets } | null>(null);
  const anchor = `${orientation ?? "-"}|${mine?.slot ?? "-"}`;
  const centreKey = layout ? `${layout.scale}|${layout.world.w}x${layout.world.h}|${anchor}` : null;
  useEffect(() => {
    const element = world.current;
    if (!element || !layout || !box) return;
    const safe = box.safe ?? NO_INSETS;
    const view = { w: box.w, h: box.h };
    const last = placed.current;
    let point: { x: number; y: number };
    if (last && last.anchor === anchor) {
      point = viewCentre(last.layout, last.view, { left: element.scrollLeft, top: element.scrollTop }, last.safe);
    } else {
      const spot = mine ? hotspots.find((h) => h.slot === mine.slot) : undefined;
      point = spot ? { x: spot.x + spot.w / 2, y: spot.y + spot.h / 2 } : plaza;
    }
    const at = scrollToCentre(layout, view, point, safe);
    element.scrollLeft = at.left;
    element.scrollTop = at.top;
    placed.current = { anchor, layout, view, safe };
    // The key stands for the layout, the box's size and the anchor.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [centreKey, hotspots, plaza]);

  // The explanation folds away whenever the island is touched (a tap, a drag, a wheel), so it never covers plots.
  useEffect(() => {
    const element = world.current;
    if (!element || screen) return;
    const fold = () => setLedeChoice(false);
    element.addEventListener("pointerdown", fold, { passive: true });
    element.addEventListener("wheel", fold, { passive: true });
    return () => {
      element.removeEventListener("pointerdown", fold);
      element.removeEventListener("wheel", fold);
    };
  }, [screen]);

  const tabSlot = hotspots.some((h) => h.slot === activeSlot) ? activeSlot : (mine?.slot ?? hotspots[0]?.slot ?? null);
  const byslot = useMemo(() => new Map(island.plots.map((p) => [p.slot, p])), [island.plots]);
  const open = openSlot != null ? byslot.get(openSlot) : undefined;
  const closeSheet = useCallback(() => setOpenSlot(null), []);
  const closePanel = useCallback(() => setPanel(null), []);
  const plotButton = useCallback(
    () => (openSlot != null ? (world.current?.querySelector<HTMLElement>(`button[data-slot="${openSlot}"]`) ?? null) : null),
    [openSlot]
  );

  function onPlotKey(event: KeyboardEvent<HTMLDivElement>) {
    const index = hotspots.findIndex((h) => h.slot === tabSlot);
    const next = index < 0 ? null : nextPlotIndex(event.key, index, hotspots.length);
    if (next == null) return;
    event.preventDefault();
    const slot = hotspots[next].slot;
    setActiveSlot(slot);
    const button = event.currentTarget.querySelector<HTMLButtonElement>(`[data-slot="${slot}"]`);
    button?.focus({ preventScroll: true });
    // Clear of the title card and the control bar (the hotspot's scroll-margin), not just on screen.
    button?.scrollIntoView?.({ block: "nearest", inline: "nearest" });
  }

  const size = screen ? PICTURE_SIZE.landscape : PICTURE_SIZE.portrait;
  const islandRect = layout ? px(layout.island) : undefined;

  return (
    <>
      <div
        ref={world}
        className={styles.world}
        data-zoom={zoom}
        data-live={live ? "true" : undefined}
        data-screen={screen ? "true" : undefined}
        data-testid="island-world"
        style={{ ["--room-top" as string]: `${room.top}px`, ["--room-bottom" as string]: `${room.bottom}px` }}
      >
        <div ref={probe} className={styles.safeProbe} aria-hidden="true" />
        <div className={styles.sizer} data-measured={layout ? "true" : "false"} style={layout ? { width: layout.world.w, height: layout.world.h } : undefined}>
          <div className={styles.islandBox} style={islandRect}>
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
          </div>
          {layout && orientation && !liveFailed ? (
            <div className={styles.canvasBox} style={px(layout.canvas)} data-ready={live ? "true" : undefined}>
              <LiveBoundary onFail={onFail}>
                <ElementalIslandCanvas
                  plots={island.plots}
                  health={island.health}
                  orientation={orientation}
                  version={version}
                  labels={labels}
                  onLabels={onLabels}
                  crop={layout.frame}
                  paused={open != null || panel != null}
                  still={reduced}
                  scroller={world}
                  className={styles.canvas}
                  onReady={onReady}
                  onFail={onFail}
                />
              </LiveBoundary>
            </div>
          ) : null}
          <div className={styles.islandBox} style={islandRect}>
            {live ? <span role="img" aria-label={alt} className={styles.liveLabel} /> : null}
            {live && labels && layout && orientation && names.length > 0 ? (
              <TeamNames names={names} scale={layout.scale} orientation={orientation} />
            ) : null}
            {interactive && board && plazaSpot ? (
              // Before the plot buttons, so a plot's 48px target wins where they touch.
              <button
                type="button"
                className={styles.hotspot}
                style={{ left: `${plazaSpot.x + plazaSpot.w / 2}%`, top: `${plazaSpot.y + plazaSpot.h / 2}%`, ["--w" as string]: `${plazaSpot.w}%`, ["--h" as string]: `${plazaSpot.h}%` }}
                aria-label={ISLAND_COPY.plazaButton}
                title={ISLAND_COPY.boardButton}
                aria-haspopup="dialog"
                data-testid="island-plaza"
                onFocus={() => setLedeChoice(false)}
                onClick={() => setPanel("board")}
              />
            ) : null}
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
                      onFocus={() => {
                        setActiveSlot(h.slot);
                        // The explanation folds for a keyboard player too, so it never covers the focused plot.
                        setLedeChoice(false);
                      }}
                      style={{ left: `${h.x + h.w / 2}%`, top: `${h.y + h.h / 2}%`, ["--w" as string]: `${h.w}%`, ["--h" as string]: `${h.h}%` }}
                      aria-label={isMine ? `${name} ${ISLAND_COPY.mine}` : name}
                      title={labels ? undefined : sheet.name}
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
      </div>

      {screen && ranking ? (
        <aside className={styles.screenRanking} style={{ width: SCREEN_RANKING_W }}>
          {ranking}
        </aside>
      ) : null}
      {screen ? (
        <div className={styles.screenHud} style={ranking ? { right: SCREEN_RANKING_W + 32 } : undefined}>
          <div className={styles.screenLevels}>{levels}</div>
          <span className={styles.screenNote}>{ISLAND_COPY.screenNote}</span>
        </div>
      ) : (
        <div className={styles.hud}>
          <header className={styles.titleCard} data-open={ledeOpen ? "true" : "false"}>
            <div className={styles.titleRow}>
              <h1 className={styles.title}>{ISLAND_COPY.title}</h1>
              {showZoom ? (
                <button
                  type="button"
                  className={`${styles.hudButton} ${styles.zoomButton}`}
                  aria-pressed={zoom === "whole"}
                  onClick={() => {
                    setLedeChoice(false);
                    setZoomChoice(zoom === "close" ? "whole" : "close");
                  }}
                >
                  {zoom === "close" ? ISLAND_COPY.zoomWhole : ISLAND_COPY.zoomClose}
                </button>
              ) : null}
              <button
                type="button"
                className={styles.foldButton}
                aria-expanded={ledeOpen}
                aria-controls="island-lede"
                aria-label={ledeOpen ? ISLAND_COPY.hideLede : ISLAND_COPY.showLede}
                onClick={() => setLedeChoice(!ledeOpen)}
              >
                <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" shapeRendering="crispEdges">
                  {ledeOpen ? <path d="M3 10h2V8h2V6h2v2h2v2h2v2h-2v-2H9V8H7v2H5v2H3z" fill="currentColor" /> : <path d="M3 4h2v2h2v2h2V6h2V4h2v2h-2v2H9v2H7V8H5V6H3z" fill="currentColor" />}
                </svg>
              </button>
            </div>
            <div id="island-lede" className={styles.titleBody} hidden={!ledeOpen}>
              <p>{ISLAND_COPY.lede}</p>
              {mine ? <p>{ISLAND_COPY.mineLine}</p> : null}
              <a className={styles.openLink} href={src.landscape} target="_blank" rel="noopener">
                {ISLAND_COPY.openPicture}
              </a>
            </div>
            {mine ? (
              <button type="button" className={styles.hudButton} onClick={() => setOpenSlot(mine.slot)}>
                {ISLAND_COPY.openMine}
              </button>
            ) : null}
          </header>
          <nav className={styles.controls} aria-label={ISLAND_COPY.title} onClickCapture={() => setLedeChoice(false)}>
            <button type="button" className={styles.hudButton} aria-haspopup="dialog" onClick={() => setPanel("legend")}>
              <MiniLevels island={island} />
              {ISLAND_COPY.legendButton}
            </button>
            {ranking ? (
              <button type="button" className={styles.hudButton} aria-haspopup="dialog" onClick={() => setPanel("ranking")}>
                {ISLAND_COPY.rankingButton}
              </button>
            ) : null}
            {learn ? (
              <button type="button" className={styles.hudButton} aria-haspopup="dialog" onClick={() => setPanel("learn")}>
                {ISLAND_COPY.learnButton}
              </button>
            ) : null}
            {board ? (
              <button type="button" className={styles.hudButton} aria-haspopup="dialog" onClick={() => setPanel("board")}>
                {ISLAND_COPY.boardButton}
              </button>
            ) : null}
          </nav>
        </div>
      )}

      {open ? (
        <PlotSheet
          sheet={plotSheet(open)}
          mine={mine && mine.slot === open.slot ? { boardHref: viewer?.boardHref ?? null } : null}
          onClose={closeSheet}
          returnFocus={plotButton}
        />
      ) : null}
      {panel ? (
        <SheetFrame labelledBy={PANEL_HEADING[panel]} onClose={closePanel} testId={`island-${panel}-sheet`}>
          {panel === "legend" ? (
            <div className={styles.panelStack}>
              {levels}
              {legend}
            </div>
          ) : panel === "ranking" ? (
            ranking
          ) : panel === "learn" ? (
            learn
          ) : (
            board
          )}
        </SheetFrame>
      ) : null}
    </>
  );
}

/** Five tiny bars on the levels button, one per element in its colour: a glance, the sheet has the numbers. */
function MiniLevels({ island }: { island: ElementalPublicIsland }) {
  return (
    <span className={styles.miniLevels} aria-hidden="true">
      {elementLevels(island.plots).map((row) => (
        <span key={row.element} className={styles.miniBar} style={{ ["--el" as string]: ELEMENT_COLOURS[row.element].cloth }}>
          <span style={{ height: `${Math.max(8, Math.round(row.fill * 100))}%` }} />
        </span>
      ))}
    </span>
  );
}

/**
 * The team names over the live island as text, sharp at any zoom: each in its
 * label's box from the picture (names.ts fits and places them), scaled with
 * the island up to LABEL_MAX_PX, shrinking round the box's middle beyond it,
 * so labels never grow into each other. Decoration only: the plot buttons
 * carry the names for screen readers and take the taps.
 */
function TeamNames({ names, scale, orientation }: { names: readonly LiveLabel[]; scale: number; orientation: Orientation }) {
  const scene = PICTURE_SIZE[orientation];
  const font = NAME_FONT[orientation].px;
  const k = Math.min(1, LABEL_MAX_PX / (font * scale));
  return (
    <div className={styles.teamNames} aria-hidden="true" style={{ fontFamily: islandNames.style.fontFamily, fontSize: font * scale * k }}>
      {names.map((n) => (
        <span
          key={n.slot}
          className={styles.teamName}
          style={{
            left: `${((n.rect.x + n.rect.w / 2) / scene.width) * 100}%`,
            top: `${(n.rect.y / scene.height) * 100}%`,
            width: n.rect.w * scale * k,
            height: n.rect.h * scale * k,
            lineHeight: `${n.rect.h * scale * k}px`,
          }}
        >
          {n.text}
        </span>
      ))}
    </div>
  );
}
