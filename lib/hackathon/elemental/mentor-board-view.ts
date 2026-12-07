/**
 * The team's real board as a mentor the team booked sees it: a view-only
 * picture of what is on the board when the page loads. Pure.
 */

/** Largest board sent to the page; a team board is a few hundred elements. */
export const BOARD_VIEW_MAX_ELEMENTS = 5000;

/**
 * The elements to draw: nothing deleted, and without `customData`, which
 * holds who made and last edited each piece (account ids) and is not needed
 * to draw it.
 */
export function boardSnapshot(elements: unknown): Record<string, unknown>[] {
  if (!Array.isArray(elements)) return [];
  const out: Record<string, unknown>[] = [];
  for (const el of elements) {
    if (!el || typeof el !== "object" || Array.isArray(el)) continue;
    const row = el as Record<string, unknown>;
    if (row.isDeleted === true || typeof row.id !== "string" || typeof row.type !== "string") continue;
    const { customData: _customData, ...rest } = row;
    out.push(rest);
    if (out.length >= BOARD_VIEW_MAX_ELEMENTS) break;
  }
  return out;
}

/** Where the page fetches one of the board's images, behind the same booking check. */
export const mentorBoardFilesBase = (bookingId: string) => `/api/hackathon/mentor/team-board/${bookingId}/files`;
export const mentorBoardImageUrl = (bookingId: string, fileId: string) => `${mentorBoardFilesBase(bookingId)}/${fileId}`;
/** The same images for staff on a team's notes page, behind the staff check. */
export const staffBoardFilesBase = (hackathonTeamId: string) => `/api/hackathon/elemental/team-notes/${hackathonTeamId}/board-files`;
