import Link from "next/link";

import { type Block, FOUNDATION_COPY, LEVEL_COPY, REACTION_COPY } from "@/lib/content/shift-high/blocks";
import { type BlockState, isUntold } from "@/lib/shift-high/foundation";
import { lastSend, type LoopTeam, toldAbout, weakPoint } from "@/lib/shift-high/loop";
import { LOOP_ROUTES } from "@/lib/shift-high/loopRoutes";

import f from "./foundation.module.css";
import s from "./loop.module.css";

/** "ได้ยินจากคนจริง", with the mentor's doubt when there is one: that is what makes a block count as a guess. */
export function levelLine(state: BlockState): string {
  const { level, verdict } = state;
  const label = isUntold(state) ? FOUNDATION_COPY.untold : LEVEL_COPY[level].label;
  return verdict?.kind === "questioned" ? `${label} · ${FOUNDATION_COPY.questioned}` : label;
}

/** Why this block is the one shown. A team that never said how it knows is not told its evidence is thin. */
export const weakLabel = (state: BlockState): string => (isUntold(state) ? FOUNDATION_COPY.unsure : FOUNDATION_COPY.riskiest);

/** What people did the last time they tried it, in the team's own words. Null when it went well, or nobody tried it. */
export function resultLine(team: LoopTeam): string | null {
  const send = lastSend(team);
  if (!send || send.reaction === "good" || send.reaction === "none") return null;
  return `คนลองแล้ว ${REACTION_COPY[send.reaction]}: ${send.happened}`;
}

/** From the product down to the roots, with the block to look at marked. */
function TracePath({ path, at }: { path: Block[]; at: Block }) {
  return (
    <ol className={f.trail} aria-label="ไล่จากของที่ทำ กลับไปถึงคนที่เจอปัญหา">
      {path.map((block) => (
        <li key={block.id} data-fix={block.id === at.id} aria-current={block.id === at.id ? "true" : undefined}>
          {block.name}
        </li>
      ))}
    </ol>
  );
}

/**
 * The block the team knows least about, and why. It explains the card's one thing and never gives a
 * second order. Needs SHIFT High's night colours (map.module.css .page).
 */
export function RiskiestBlock({ team }: { team: LoopTeam }) {
  const { block, path } = weakPoint(team);
  const state = team.foundation[block.id];
  const agreed = team.focus?.block === block.id;
  const result = resultLine(team);
  // A team that has not sent or shown anything yet has nothing to weigh.
  if (!state.evidence && team.sends.length === 0) return null;
  return (
    <section className={f.risk} aria-label={FOUNDATION_COPY.title}>
      <p className={f.label}>{agreed ? FOUNDATION_COPY.why : weakLabel(state)}</p>
      <h2>{block.name}</h2>
      {/* DRAFT */}
      <p>{toldAbout(team, block) ?? FOUNDATION_COPY.nothing}</p>
      <p className={s.soft}>{`${FOUNDATION_COPY.sure}: ${levelLine(state)}`}</p>
      {/* The card already gives the reason when the team is sent back to this block. */}
      {state.verdict?.kind === "questioned" && !agreed && (
        <p>
          <b>{state.verdict.mentor}</b> {state.verdict.why}
        </p>
      )}
      {result && (
        <details className={s.fold}>
          <summary>รู้ได้ยังไงว่าเป็นเรื่องนี้</summary>
          <p>{result}</p>
          <p>{path ? FOUNDATION_COPY.trace : FOUNDATION_COPY.cant}</p>
          {path && <TracePath path={path} at={block} />}
          <p className={s.soft}>{FOUNDATION_COPY.back}</p>
        </details>
      )}
      <Link className={s.link} href={LOOP_ROUTES.foundation(block.id)}>
        {/* DRAFT */}
        ดูทุกเรื่องที่ทีมต้องรู้
      </Link>
    </section>
  );
}
