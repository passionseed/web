import Link from "next/link";

import { type Block, FOUNDATION_COPY, LEVEL_COPY } from "@/lib/content/shift-high/blocks";
import { type BlockState, type Foundation, riskiest, traceBack } from "@/lib/shift-high/foundation";
import { lastSend, type LoopTeam, poorReaction } from "@/lib/shift-high/loop";
import { LOOP_ROUTES } from "@/lib/shift-high/loopRoutes";

import f from "./foundation.module.css";
import s from "./loop.module.css";

/** The one block to look at: after a poor reaction the one the trace back finds, otherwise the riskiest. */
export function blockToFix(team: LoopTeam): { block: Block; path: Block[] | null } {
  if (!poorReaction(lastSend(team)?.reaction)) return { block: riskiest(team.foundation, team.stop), path: null };
  const trace = traceBack(team.foundation, team.stop);
  return { block: trace.fix, path: trace.path };
}

/** "ได้ยินจากคนจริง", with the mentor's doubt when there is one: that is what makes a block count as a guess. */
export function levelLine({ level, verdict }: BlockState): string {
  const { label } = LEVEL_COPY[level];
  return verdict?.kind === "questioned" ? `${label} · ${FOUNDATION_COPY.questioned}` : label;
}

/** From the product down to the roots, with the block to fix marked. */
export function TracePath({ path, fix, state, compact }: { path: Block[]; fix: Block; state: Foundation; compact?: boolean }) {
  return (
    <ol className={compact ? f.trail : f.path} aria-label="ไล่จากของที่ทำ ลงไปถึงฐาน">
      {path.map((block) => (
        <li key={block.id} data-fix={block.id === fix.id} aria-current={block.id === fix.id ? "true" : undefined}>
          <span>{block.name}</span>
          {!compact && <span>{levelLine(state[block.id])}</span>}
        </li>
      ))}
    </ol>
  );
}

/** Compact: the block to look at and what it stands on. Needs SHIFT High's night colours (map.module.css .page). */
export function RiskiestBlock({ team }: { team: LoopTeam }) {
  const { block, path } = blockToFix(team);
  const state = team.foundation[block.id];
  return (
    <section className={f.risk} aria-label={FOUNDATION_COPY.title}>
      {path && (
        <>
          <p>{FOUNDATION_COPY.trace}</p>
          <p className={s.soft}>{FOUNDATION_COPY.back}</p>
          <TracePath path={path} fix={block} state={team.foundation} compact />
        </>
      )}
      {/* DRAFT */}
      <p className={f.label}>{path ? "แก้ข้อนี้ข้อเดียว" : FOUNDATION_COPY.riskiest}</p>
      <h2>{block.name}</h2>
      {/* DRAFT */}
      <p>{state.evidence?.text ?? "ยังไม่มีหลักฐาน"}</p>
      {state.verdict?.kind === "questioned" && (
        <p>
          <b>{state.verdict.mentor}</b> {state.verdict.why}
        </p>
      )}
      <Link className={s.link} href={LOOP_ROUTES.foundation(block.id)}>
        {/* DRAFT */}
        ดูฐานของทีม
      </Link>
    </section>
  );
}
