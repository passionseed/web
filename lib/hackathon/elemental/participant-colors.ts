import type { ColorBy } from "./participants";

/**
 * Colours for the participants dashboard. Eight categorical hues in a fixed
 * order, checked for colour-blind separation and contrast on the admin's
 * dark card (#020817). A group keeps its colour in every chart and under
 * every filter: Camp Hub is the same aqua as a tracked link and as a
 * "where did you see the post" answer.
 */
export const SERIES = ["#338ced", "#e76624", "#00a888", "#d28e05", "#e24d8b", "#0aac23", "#9887ef", "#eb6263"] as const;
/** "Other", "No tracked link", "Not paid yet". */
export const NEUTRAL = "#64748b";
/** "Not asked yet": people from before a question existed. */
export const QUIET = "#334155";
/** Sequential (heatmap): one hue, transparent to full. */
export const SEQUENTIAL_RGB = "51 140 237";

const FIXED: Record<ColorBy, Record<string, string>> = {
  status: { Paid: SERIES[0], "Not paid yet": NEUTRAL },
  link: {
    "Team invite link": SERIES[0],
    Poster: SERIES[1],
    "Camp Hub": SERIES[2],
    Instagram: SERIES[3],
    "passionseed.org": SERIES[4],
    "No tracked link": NEUTRAL,
  },
  heard: {
    "Passion Seed": SERIES[0],
    Contester: SERIES[1],
    "Camp Hub": SERIES[2],
    "The Next Decade": SERIES[3],
    "DooDee Future": SERIES[4],
    "อื่นๆ": NEUTRAL,
    Other: NEUTRAL,
    "Not asked yet": QUIET,
  },
  // Grades are ordered, so they get steps of one blue ramp, not separate hues.
  grade: {
    "M.1": "#cce3fd",
    "M.2": "#b6d5f8",
    "M.3": "#9dc8f7",
    "M.4": "#6aabf1",
    "M.5": "#338ced",
    "M.6": "#1b64be",
    Other: NEUTRAL,
    "Not asked yet": QUIET,
  },
};

/** Hues left for groups not named above (new tracked links), in order; past them, grey. */
const SPARE = [SERIES[5], SERIES[6], SERIES[7]];

const isMuted = (c: string) => c === NEUTRAL || c === QUIET;

/**
 * Colour and order for every group of a dimension. Pass the groups from all
 * sign-ups, not the filtered ones, so filtering never repaints a group.
 */
export function paletteFor(by: ColorBy, groups: Iterable<string>): { order: string[]; color: Map<string, string> } {
  const fixed = FIXED[by];
  const fixedOrder = Object.keys(fixed);
  const known = new Set(groups);
  const extra = [...known].filter((g) => !(g in fixed)).sort((a, b) => a.localeCompare(b));
  const color = new Map<string, string>();
  for (const g of fixedOrder) color.set(g, fixed[g]);
  extra.forEach((g, i) => color.set(g, SPARE[i] ?? NEUTRAL));
  const present = [...fixedOrder.filter((g) => known.has(g)), ...extra];
  // Coloured groups first, grey ones last, so the eye lands on the named channels.
  const order = [...present.filter((g) => !isMuted(color.get(g)!)), ...present.filter((g) => isMuted(color.get(g)!))];
  return { order, color };
}
