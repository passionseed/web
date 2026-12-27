/**
 * The team note post in a team's own Discord channel (features/teamnotes.ts,
 * HAC-118). Thai first, short, no em dashes, no staff names. [TH-REVIEW]
 */
export const TEAM_NOTES_POST = {
  // [TH-REVIEW] one post per team note; the note itself is quoted below the first line.
  post: (body: string, url: string | null) =>
    ["📝 ทีมงานเขียนความเห็นถึงทีม", ...body.split("\n").map((line) => `> ${line}`), ...(url ? [`อ่านทั้งหมด: <${url}>`] : [])].join("\n"),
} as const;
