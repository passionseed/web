/**
 * The two pages that share this design (Angpao, 2026-12-16):
 * - "winners": Request for Winners, for contest winners only, and free. It keeps the lines about
 *   having won. Nobody pays: its button opens a short free form, which ends on a screen that tells
 *   the winner to message the team on LINE.
 * - "high": Shift[High], open to anyone and paid. Every line about winning is left out.
 */
export type Variant = "winners" | "high";

export const VARIANTS: Record<
  Variant,
  {
    /** The name on the first screen, one entry per line. */
    wordmark: readonly string[];
    cta: { href: string; label: string; external: boolean };
    /** Questions from the live page that do not fit this page, by key. */
    hideQuestions: readonly string[];
  }
> = {
  winners: {
    wordmark: ["Request for", "Winners"],
    cta: { href: "#apply", label: "สมัครเลย", external: false },
    hideQuestions: ["pay", "ask"],
  },
  high: {
    wordmark: ["Shift[High]"],
    cta: { href: "#pay", label: "สมัครเลย", external: false },
    hideQuestions: ["who", "elemental", "money"],
  },
};
