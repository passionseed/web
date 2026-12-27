"use client";

import { Fragment } from "react";

import { EL, EL_FONT, EL_GROUND } from "@/components/hackathon/poster/elemental/brand";
import type { JudgeTeam } from "@/lib/hackathon/elemental/final-score";

import { RULE, Tag } from "../kit-ui";
import { FOCUS, fine, type ElementInfo } from "./ui";

export type RailState = "saved" | "pending" | "draft" | "error" | "empty";

/**
 * The sticky bar: every team as its pitch number, in pitch order, with what
 * is done. The judge always sees where they are and what is left, without
 * holding it in their head.
 */
export function TeamRail({
  teams,
  current,
  stateOf,
  elements,
  scoredCount,
  failed,
  view,
  onPick,
  onView,
}: {
  teams: JudgeTeam[];
  current: number;
  stateOf: (id: string) => RailState;
  elements: ElementInfo;
  scoredCount: number;
  /** Teams whose last save failed. */
  failed: number;
  view: "score" | "compare";
  onPick: (index: number) => void;
  onView: (view: "score" | "compare") => void;
}) {
  const manyElements = new Set(teams.map((t) => t.element)).size > 1;

  return (
    <nav aria-label="ลำดับนำเสนอ" className="sticky top-0 z-20 -mx-5 px-5 py-3 sm:-mx-10 sm:px-10" style={{ backgroundColor: EL_GROUND.bar, borderBottom: RULE }}>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <p className="text-[14px]" style={{ fontFamily: EL_FONT.mono, ...fine }}>
          ให้คะแนนแล้ว{" "}
          <span style={{ color: EL.cream }}>
            {scoredCount} จาก {teams.length}
          </span>{" "}
          ทีม
          {failed > 0 && (
            <span style={{ color: EL.flameLight }}>
              {" "}
              · บันทึกไม่สำเร็จ {failed} ทีม
            </span>
          )}
        </p>
        <button
          type="button"
          onClick={() => onView(view === "score" ? "compare" : "score")}
          className={`min-h-10 px-3 text-[15px] ${FOCUS}`}
          style={{ border: RULE, color: EL.cream }}
          aria-pressed={view === "compare"}
        >
          {view === "score" ? "เทียบทุกทีม" : "กลับไปให้คะแนน"}
        </button>
      </div>

      <ol className="mt-2 flex flex-wrap items-center gap-1.5">
        {teams.map((team, i) => {
          const state = stateOf(team.id);
          const here = view === "score" && i === current;
          const el = elements[team.element];
          const accent = el?.color ?? EL.cream;
          const startsGroup = manyElements && (i === 0 || teams[i - 1].element !== team.element);
          return (
            <Fragment key={team.id}>
              {startsGroup && (
                <li className={i === 0 ? "mr-1" : "ml-2 mr-1"} aria-hidden="true">
                  <Tag color={accent} size={12}>
                    {el?.th ?? team.element}
                  </Tag>
                </li>
              )}
              <li>
                <button
                  type="button"
                  onClick={() => onPick(i)}
                  aria-current={here ? "step" : undefined}
                  aria-label={`ลำดับ ${i + 1} ${team.label}: ${STATE_TH[state]}`}
                  title={team.label}
                  className={`relative flex h-10 min-w-10 items-center justify-center px-2 text-[15px] ${FOCUS}`}
                  style={{
                    fontFamily: EL_FONT.mono,
                    backgroundColor: state === "saved" ? "rgba(243,239,230,0.16)" : "transparent",
                    border: here ? `2px solid ${accent}` : state === "draft" || state === "pending" ? `1px dashed ${EL.creamSoft}` : state === "error" ? `1px solid ${EL.flameLight}` : RULE,
                    color: state === "empty" && !here ? EL.creamSoft : EL.cream,
                    fontWeight: here ? 700 : 400,
                  }}
                >
                  {i + 1}
                  {state === "saved" && (
                    <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full text-[10px] leading-none" style={{ backgroundColor: EL.cream, color: EL.char }} aria-hidden="true">
                      ✓
                    </span>
                  )}
                </button>
              </li>
            </Fragment>
          );
        })}
      </ol>
    </nav>
  );
}

const STATE_TH: Record<RailState, string> = { saved: "ให้คะแนนแล้ว", pending: "รอบันทึก", draft: "ยังไม่ครบ 4 ข้อ", error: "บันทึกไม่สำเร็จ", empty: "ยังไม่ได้ให้คะแนน" };
