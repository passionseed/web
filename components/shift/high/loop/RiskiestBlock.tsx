import Link from "next/link";

import { type Block, FOUNDATION_COPY, LEVEL_COPY } from "@/lib/content/shift-high/blocks";
import type { BlockState } from "@/lib/shift-high/foundation";
import { type LoopTeam, weakPoint } from "@/lib/shift-high/loop";
import { LOOP_ROUTES } from "@/lib/shift-high/loopRoutes";

import f from "./foundation.module.css";
import s from "./loop.module.css";

/** "ได้ยินจากคนจริง", with the mentor's doubt when there is one: that is what makes a block count as a guess. */
export function levelLine({ level, verdict }: BlockState): string {
  const { label } = LEVEL_COPY[level];
  return verdict?.kind === "questioned" ? `${label} · ${FOUNDATION_COPY.questioned}` : label;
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
  return (
    <section className={f.risk} aria-label={FOUNDATION_COPY.title}>
      <p className={f.label}>{agreed ? FOUNDATION_COPY.why : FOUNDATION_COPY.riskiest}</p>
      <h2>{block.name}</h2>
      {/* DRAFT */}
      <p>{state.evidence ? `ตอนนี้ทีมมี: ${state.evidence.text}` : "ยังไม่มีหลักฐาน"}</p>
      {/* The card already gives the reason when the team is sent back to this block. */}
      {state.verdict?.kind === "questioned" && !agreed && (
        <p>
          <b>{state.verdict.mentor}</b> {state.verdict.why}
        </p>
      )}
      {path && (
        <details className={s.fold}>
          <summary>รู้ได้ยังไงว่าเป็นเรื่องนี้</summary>
          <p>{FOUNDATION_COPY.trace}</p>
          <TracePath path={path} at={block} />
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
