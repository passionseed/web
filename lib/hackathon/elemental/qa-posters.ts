/**
 * Which owner Q&A speakers have a published poster sheet (PR #622): the
 * feed-size image public/hackathon/poster/elemental/qa/sheets/qa-<org>.webp,
 * exported from /hackathon/poster/elemental/qa. The bot attaches it to the
 * 5-minute reminder (ELEMENTAL_QA_STUDENT_REMINDER). A list, not a file
 * check: public/ is served by the CDN and isn't on the server's disk.
 * __tests__/qa-posters.test.ts checks every listed file exists and every
 * poster session (QA_SESSIONS) is listed. A new poster: export its sheet,
 * then add its org here.
 */

export const QA_POSTER_DIR = "/hackathon/poster/elemental/qa/sheets";

export const QA_POSTER_ORGS: readonly string[] = ["enlaw", "breath-council-cm", "mekong-school", "airgradient", "panthipa", "waraporn-cmu"];

/** The org's poster sheet as a path on this site, or null when it has none. */
export function qaPosterPath(org: string): string | null {
  return QA_POSTER_ORGS.includes(org) ? `${QA_POSTER_DIR}/qa-${org}.webp` : null;
}
