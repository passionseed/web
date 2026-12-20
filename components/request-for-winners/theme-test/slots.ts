/**
 * Empty slots on the seven-block /shift-high page (2026-12-20). Big writes every word here; until
 * then each slot shows its own key, on /shift-high and /request-for-winners alike. One comment per
 * key: where it shows, and what it must answer. Facts (price, dates, names) stay in ../facts.ts.
 */
export const SLOTS = {
  /** Hero and finale, the paid way in (opens #pay): for a team with a project that didn't win. Must say ฿499. */
  S1_A: "[S1_A]",
  /** Hero and finale, the free way in (jumps to the free row in the price block): won or reached the finals? Free, whole team. */
  S1_B: "[S1_B]",
  /** Hero and finale, links to /shift: no project yet? Where to start instead. */
  S1_C: "[S1_C]",

  /** Map block, what-you-get item 1, title: the first thing a team gets. */
  G1_TITLE: "[G1 title]",
  /** Map block, what-you-get item 1, one line under the title: what it is, in a student's words. */
  G1_BODY: "[G1]",
  /** Map block, what-you-get item 2, title. */
  G2_TITLE: "[G2 title]",
  /** Map block, what-you-get item 2, one line under the title. */
  G2_BODY: "[G2]",
  /** Map block, what-you-get item 3, title. */
  G3_TITLE: "[G3 title]",
  /** Map block, what-you-get item 3, one line under the title. */
  G3_BODY: "[G3]",
  /** Map block, what-you-get item 4, title. */
  G4_TITLE: "[G4 title]",
  /** Map block, what-you-get item 4, one line under the title. */
  G4_BODY: "[G4]",

  /** Week 1 block, heading: what a team has done by the end of its first week. */
  S2_TITLE: "[S2_TITLE]",
  /** Week 1 block, step 1: the first thing the team does. */
  S2_1: "[S2_1]",
  /** Week 1 block, step 2: what comes next. */
  S2_2: "[S2_2]",
  /** Week 1 block, step 3: what the team holds at the end of week 1. */
  S2_3: "[S2_3]",

  /** Under the calendar, one line: what happens in each session, or why this rhythm. */
  S4: "[S4]",

  /** Proof block, the one line above the Growa example: building is easy with AI, real use is the hard part. */
  AI_LINE: "[AI_LINE]",

  /** Price block, paid row, the "Mentor" line: who mentors and how often, in Big's words. */
  S5: "[S5]",
  /** Price block, free row, next to "ฟรี": who it is for (winners and finalists of any contest, the whole team). */
  FREE_WHO: "[FREE_WHO]",
} as const;
