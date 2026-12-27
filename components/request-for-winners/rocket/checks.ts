/**
 * The live checks of the launch, as pure functions of scroll progress p
 * (0..1 through the launch section). Stage 1's checks ("Test viability") run
 * while the rocket climbs, and two fail once before passing on the retry: the
 * struggle of shot 3. Stage 2's checks ("Prepare for launch") run on the
 * mission control consoles, in order, without failing.
 */

export type CheckState = "pending" | "checking" | "failed" | "passed";

export const CHECK_RUNS: Record<0 | 1, { start: number; step: number; fails: number[] }> = {
  0: { start: 0.262, step: 0.052, fails: [1, 3] },
  1: { start: 0.71, step: 0.024, fails: [] },
};

export function checkState(p: number, index: 0 | 1, i: number): CheckState {
  const run = CHECK_RUNS[index];
  const s = run.start + i * run.step;
  if (p < s) return "pending";
  if (!run.fails.includes(i)) return p < s + 0.016 ? "checking" : "passed";
  if (p < s + 0.012) return "checking";
  if (p < s + 0.026) return "failed";
  if (p < s + 0.036) return "checking";
  return "passed";
}

/** The check a screen should show at p: the one running, else the last one that ran (or the first, before any). */
export function activeCheck(p: number, index: 0 | 1, count: number): number {
  const run = CHECK_RUNS[index];
  let active = 0;
  for (let i = 0; i < count; i++) if (p >= run.start + i * run.step) active = i;
  return active;
}
