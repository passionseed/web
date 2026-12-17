import type { CSSProperties } from "react";

import { ELEMENT_COLOURS } from "@/bot/assets/elemental/sprites";
import { RANK_COPY as C, type IslandRanking as Ranking, type RankedTeam } from "@/lib/hackathon/elemental/island-rank";
import { ELEMENT_LABELS } from "@/lib/elemental/core/elements";
import type { ElementalPublicPlot } from "@/lib/supabase/elemental";

import styles from "./ranking.module.css";

/**
 * The ranking on /hackathon/island (HAC-118): ranks 1-20 above a solid cut
 * line (Demo Day), ranks 21-30 in a dashed "not closed yet" zone, and only
 * counts below that, so no team is publicly listed at the bottom. A
 * signed-in student sees their own team's rank wherever it is. How rank is
 * worked out is said in plain words at the top. Shows project names, plot
 * numbers and ranks only: never a score, a note or a staff name.
 */
export interface IslandRankingProps {
  ranking: Ranking;
  plots: readonly ElementalPublicPlot[];
  /** The signed-in student's own plot, or null. */
  mySlot?: number | null;
  /** ?screen=1 (a projector): rows in columns so the whole race fits. */
  screen?: boolean;
}

type ElementStyle = CSSProperties & { "--el": string };

function Row({ team, plot, mine }: { team: RankedTeam; plot: ElementalPublicPlot; mine: boolean }) {
  const style: ElementStyle = { "--el": ELEMENT_COLOURS[plot.element].cloth };
  return (
    <li className={`${styles.row}${mine ? ` ${styles.mine}` : ""}`} style={style} data-rank={team.rank} data-zone={team.zone}>
      <span className={styles.rank}>{team.rank}</span>
      <span className={styles.project}>
        {plot.projectName}
        {mine ? <span className={styles.tag}>{C.mine}</span> : null}
      </span>
      <span className={styles.element}>
        <span className={styles.swatch} aria-hidden="true" />
        {ELEMENT_LABELS[plot.element].th}
      </span>
    </li>
  );
}

export function IslandRanking({ ranking, plots, mySlot = null, screen = false }: IslandRankingProps) {
  const plotOf = new Map(plots.map((p) => [p.slot, p]));
  const withPlot = ranking.ranked.filter((t) => plotOf.has(t.slot));
  const onsite = withPlot.filter((t) => t.zone === "onsite");
  const open = withPlot.filter((t) => t.zone === "open");
  const rest = withPlot.filter((t) => t.zone === "rest");
  const mine = mySlot === null ? null : (withPlot.find((t) => t.slot === mySlot) ?? null);
  const unrated = ranking.unrated.filter((slot) => plotOf.has(slot));
  const mineUnrated = mySlot !== null && unrated.includes(mySlot);
  // The cut line only means something once a team sits below it.
  const belowCut = open.length > 0 || rest.length > 0;

  return (
    <section className={`${styles.section}${screen ? ` ${styles.screen}` : ""}`} aria-labelledby="island-ranking" data-testid="island-ranking">
      <h2 id="island-ranking" className={styles.title}>
        {C.heading}
      </h2>
      <p className={styles.how}>{C.how}</p>
      {mine ? <p className={styles.mineLine}>{C.mineRank(mine.rank)}</p> : mineUnrated ? <p className={styles.mineLine}>{C.mineUnrated}</p> : null}

      {withPlot.length === 0 ? (
        mineUnrated ? null : <p className={styles.note}>{C.none}</p>
      ) : (
        <>
          <h3 className={styles.zoneTitle}>{C.onsiteTitle}</h3>
          <ol className={styles.list} aria-label={C.onsiteTitle}>
            {onsite.map((t) => (
              <Row key={t.slot} team={t} plot={plotOf.get(t.slot)!} mine={t.slot === mySlot} />
            ))}
          </ol>
          {belowCut ? (
            <p className={styles.cut} role="separator" aria-label={C.cutLine}>
              {C.cutLine}
            </p>
          ) : null}
          {open.length > 0 ? (
            <>
              <h3 className={styles.openTitle}>{C.openTitle}</h3>
              <p className={styles.openBody}>{C.openBody}</p>
              <ol className={styles.open} aria-label={C.openTitle}>
                {open.map((t) => (
                  <Row key={t.slot} team={t} plot={plotOf.get(t.slot)!} mine={t.slot === mySlot} />
                ))}
              </ol>
            </>
          ) : null}
          {rest.length > 0 ? <p className={styles.note}>{C.rest(rest.length)}</p> : null}
        </>
      )}
      {unrated.length > 0 && withPlot.length > 0 ? <p className={styles.note}>{C.unrated(unrated.length)}</p> : null}
      <p className={styles.note}>{C.prizes}</p>
    </section>
  );
}
