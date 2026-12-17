import type { CSSProperties } from "react";

import { ELEMENT_COLOURS } from "@/bot/assets/elemental/sprites";
import { ELEMENT_LABELS, type ElementKey } from "@/lib/elemental/core/elements";
import type { IslandRanking as Ranking } from "@/lib/hackathon/elemental/island-rank";
import { ELEMENTAL_EVENT_EDITION, type ElementalPublicIsland } from "@/lib/supabase/elemental";

import { ISLAND_COPY } from "./copy";
import { EventBoard, IslandLearn, type EventBoardProps, type IslandLearnProps } from "./IslandPanels";
import styles from "./island.module.css";
import { ElementalIslandMap } from "./live/ElementalIslandMap";
import { elementLevels, pictureVersion, plotLabel, type IslandViewer } from "./model";
import { IslandRanking } from "./ranking/IslandRanking";
import { ScreenRefresh } from "./ScreenRefresh";

/**
 * The island page, full screen: the living island edge to edge
 * (ElementalIslandMap, a client component: the PNG first, the canvas over
 * it, the title card and floating controls over that, a sheet per plot).
 * The five element level bars, the plot legend (plot number, project,
 * element) and the ranking (HAC-118) are server-rendered here and open in
 * sheets from the controls; on the shared screen the ranking stands beside
 * the island.
 * Two more sheets reach past the island itself: the lessons (`learn`, only
 * while /hackathon/island/learn is open) and the event board (`board`: the
 * schedule and the speaker sessions; the plaza opens it too). Neither shows
 * on the shared screen.
 *
 * `island` null means the island cannot be read right now. An island with no
 * plots is the plaza alone. Nothing here names a person: plots carry a
 * project name, an element and counts only.
 */
export interface ElementalIslandViewProps {
  island: ElementalPublicIsland | null;
  /** ?screen=1: the shared-screen layout, refreshed every 60 s. */
  screen?: boolean;
  /** Path of the PNG route. */
  pngPath?: string;
  /** The signed-in student's own plot (island-viewer.ts); null or absent is the public view. Ignored on the screen. */
  viewer?: IslandViewer | null;
  /** Rank and the onsite cut (HAC-118); null or absent hides the ranking. */
  ranking?: Ranking | null;
  /** The lessons sheet (lessonsOpen()); null or absent hides its button. Ignored on the screen. */
  learn?: IslandLearnProps | null;
  /** The event board sheet; null or absent hides its button and the plaza's. Ignored on the screen. */
  board?: EventBoardProps | null;
}

type ElementStyle = CSSProperties & { "--el": string };

function elementStyle(element: ElementKey): ElementStyle {
  return { "--el": ELEMENT_COLOURS[element].cloth };
}

function pngUrl(pngPath: string, island: ElementalPublicIsland, layout: "landscape" | "portrait"): string {
  const params = new URLSearchParams({ layout, v: pictureVersion(island.plots, island.health) });
  if (island.edition !== ELEMENTAL_EVENT_EDITION) params.set("edition", island.edition);
  return `${pngPath}?${params.toString()}`;
}

function LevelBars({ island }: { island: ElementalPublicIsland }) {
  return (
    <section aria-labelledby="island-levels">
      <h2 id="island-levels" className={styles.sectionTitle}>
        {ISLAND_COPY.levelsHeading}
      </h2>
      <ul className={styles.levels}>
        {elementLevels(island.plots).map((row) => (
          <li key={row.element} className={styles.level} style={elementStyle(row.element)} data-element={row.element}>
            <span className={styles.levelName}>
              {ELEMENT_LABELS[row.element].th} <span lang="en">{ELEMENT_LABELS[row.element].en}</span>
            </span>
            <span className={styles.levelLine}>{ISLAND_COPY.levelLine(row.level, row.teams)}</span>
            <div
              className={styles.bar}
              role="meter"
              aria-label={ELEMENT_LABELS[row.element].th}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(row.fill * 100)}
            >
              <div className={styles.barFill} style={{ width: `${(row.fill * 100).toFixed(1)}%` }} />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Legend({ island }: { island: ElementalPublicIsland }) {
  return (
    <section aria-labelledby="island-legend">
      <h2 id="island-legend" className={styles.sectionTitle}>
        {ISLAND_COPY.legendHeading}
      </h2>
      {island.plots.length === 0 ? (
        <p className={styles.empty}>{ISLAND_COPY.legendEmpty}</p>
      ) : (
        <>
          <div className={styles.legendHead} aria-hidden="true">
            <span>{ISLAND_COPY.legendPlot}</span>
            <span>{ISLAND_COPY.legendProject}</span>
            <span>{ISLAND_COPY.legendElement}</span>
          </div>
          <ol className={styles.legend} data-testid="island-legend">
            {island.plots.map((p) => (
              <li key={p.slot} className={styles.legendRow} style={elementStyle(p.element)} data-slot={p.slot}>
                <span className={styles.plotNo}>{plotLabel(p.slot)}</span>
                <span className={styles.project}>{p.projectName}</span>
                <span className={styles.element}>
                  <span className={styles.swatch} aria-hidden="true" />
                  {ELEMENT_LABELS[p.element].th}
                </span>
              </li>
            ))}
          </ol>
        </>
      )}
    </section>
  );
}

export function ElementalIslandView({
  island,
  screen = false,
  pngPath = "/hackathon/island/png",
  viewer = null,
  ranking = null,
  learn = null,
  board = null,
}: ElementalIslandViewProps) {
  return (
    <main className={`${styles.page}${screen ? ` ${styles.screen}` : ""}`}>
      {screen ? <ScreenRefresh seconds={60} /> : null}
      {island ? (
        <ElementalIslandMap
          island={island}
          screen={screen}
          viewer={screen ? null : viewer}
          src={{ landscape: pngUrl(pngPath, island, "landscape"), portrait: pngUrl(pngPath, island, "portrait") }}
          alt={island.plots.length > 0 ? ISLAND_COPY.pictureAlt(island.plots.length) : ISLAND_COPY.plazaAlt}
          levels={<LevelBars island={island} />}
          legend={<Legend island={island} />}
          learn={!screen && learn ? <IslandLearn {...learn} /> : null}
          board={!screen && board ? <EventBoard {...board} /> : null}
          ranking={ranking ? <IslandRanking ranking={ranking} plots={island.plots} mySlot={screen ? null : (viewer?.slot ?? null)} screen={screen} /> : null}
        />
      ) : (
        <div className={styles.unavailableBox}>
          {screen ? null : <h1 className={styles.title}>{ISLAND_COPY.title}</h1>}
          <p className={styles.unavailable} role="status">
            {ISLAND_COPY.unavailable}
          </p>
        </div>
      )}
    </main>
  );
}
