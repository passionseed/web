import { ElementIcon } from "@/components/hackathon/poster/elemental/element-icons";
import { EL_GROUND as G } from "@/components/hackathon/poster/elemental/brand";
import { FEEDBACK_STEPS, NAME_STEP, STEP_COUNT } from "@/lib/hackathon/elemental/feedback";

import { accent, mono } from "./ui";
import { Glyph } from "./widgets/shared";

const STEPS: { element: (typeof FEEDBACK_STEPS)[number]["element"] | null; title: string }[] = [...FEEDBACK_STEPS.map((s) => ({ element: s.element, title: s.title })), NAME_STEP];

/** The certificate's seal, the last stop after the five elements. */
const SEAL = ["..#####..", ".#.....#.", "#..###..#", "#.#...#.#", "#.#...#.#", "#..###..#", ".#.....#.", "..#####..", "..#...#..", ".#.....#."];

/**
 * The form's progress as the five elements, then the seal: each step lights
 * its element up, Earth to Aether. Done steps keep their colour, the current
 * one is marked, the rest wait in grey.
 */
export function ElementProgress({ step }: { step: number }) {
  return (
    <div
      role="progressbar"
      aria-valuemin={1}
      aria-valuemax={STEP_COUNT}
      aria-valuenow={step + 1}
      aria-valuetext={`ขั้น ${step + 1} จาก ${STEP_COUNT}: ${STEPS[step]?.title ?? ""}`}
    >
      <ol className="grid grid-cols-6 gap-0.5">
        {STEPS.map((s, i) => {
          const done = i < step;
          const current = i === step;
          const lit = done || current;
          return (
            <li key={s.element ?? "seal"} className="flex flex-col items-center gap-1.5">
              <span
                className="flex h-11 w-11 items-center justify-center rounded-full transition-[background-color,transform] duration-300"
                style={{
                  backgroundColor: current ? "rgba(243,239,230,0.08)" : "transparent",
                  boxShadow: current ? `inset 0 0 0 1px ${accent(s.element)}` : "none",
                  transform: current ? "scale(1.06)" : "none",
                }}
              >
                {s.element ? (
                  <ElementIcon element={s.element} size={22} id={`progress-${s.element}`} color={lit ? undefined : "rgba(243,239,230,0.2)"} />
                ) : (
                  <Glyph rows={SEAL} color={lit ? accent(null) : "rgba(243,239,230,0.2)"} cell={2.2} />
                )}
              </span>
              <span className="text-center text-[11px] leading-normal sm:text-[12px]" style={{ color: lit ? G.text : G.fine, fontWeight: current ? 600 : 400 }}>
                {s.title}
              </span>
            </li>
          );
        })}
      </ol>
      <div className="mt-3 h-[3px] w-full overflow-hidden rounded-full" style={{ backgroundColor: G.ruleSoft }} aria-hidden="true">
        <div
          className="h-full rounded-full transition-[width] duration-500 ease-out"
          style={{ width: `${((step + 1) / STEP_COUNT) * 100}%`, background: `linear-gradient(90deg, ${STEPS.slice(0, step + 1).map((s) => accent(s.element)).join(", ")}${step === 0 ? `, ${accent(STEPS[0].element)}` : ""})` }}
        />
      </div>
      <p className="sr-only" style={mono}>
        ขั้น {step + 1} จาก {STEP_COUNT}
      </p>
    </div>
  );
}
