# Elemental team notes

Staff and mentors leave notes on each Elemental team and rate the project; the
team reads the notes meant for it. Linear HAC-116 (v1, PR #642) and HAC-118 (v2).

## Pages and code

| What | Where |
|---|---|
| Notes page (staff view and team view) | `app/hackathon/elemental/team-notes/[teamId]/` (`page.tsx`, `actions.ts`) |
| Rules, copy, quick scale, note kinds | `lib/hackathon/elemental/team-notes.ts` |
| Data access (admin client, after an access check) | `lib/supabase/elemental-team-notes.ts` |
| Whiteboard unread dot | `components/hackathon/elemental/team-notes/TeamNotesUnreadDot.tsx`, mounted in `components/whiteboard/WhiteboardRoom.tsx` |
| Unread count API | `app/api/hackathon/elemental/team-notes/unread/route.ts` (`GET ?board=<whiteboard id>`) |
| Discord post of team notes | `bot/src/elemental/features/teamnotes.ts`, copy in `bot/src/elemental/copy/teamNotes.ts` |

`[teamId]` is `hackathon_event_teams.id`. Who sees what (`resolveTeamNotesViewer`):
Host, Safety, Helper, Mentor (Discord roles) or a site admin get the staff view;
a student whose own paid sign-up is on that team gets the team view; everyone
else gets a 404.

## Two kinds of note

- **memo** (`เฉพาะทีมงาน`): staff and mentors only. Never shown to a student.
- **team** (`ทีมเห็น`): the team reads it on the notes page, gets the whiteboard dot, and (when the flag is on) a post in its Discord channel.

The writer must pick one (`parseNoteKind`, no default in the form). On screen a
memo has a dashed edge and a team note a solid one, in the form and the list.

Every path to a student filters twice: SQL asks for `kind = 'team'`, then
`isTeamVisible` checks each row again. The bot functions `elemental_bot_team_notes_due`
and `_mark` read `kind = 'team'` only, and the bot checks `isPostable` again.
The unread API returns a count and a link, never text. No notes table is in a
realtime publication. Tests: `lib/hackathon/elemental/__tests__/team-notes-memo-leak.test.ts`
(static: migration, publications, which files name the table),
`lib/supabase/__tests__/elemental-team-notes.test.ts` (team view stays memo-free even when the query is wrong),
`bot/src/elemental/__tests__/teamnotes.test.ts`.

v1 notes: the v1 page showed the team every note, so migration
`20261207100000_elemental_team_notes_v2.sql` backfills them as `team`. New rows
default to `memo` in the database, so a writer that forgets the kind stays private.

## Rollout order and rollback (important)

1. Apply the migration, then deploy the web. Before the web deploy, the v1 page still shows every note to the team, but nobody can write a memo yet (v1 inserts get the `memo` default, so at worst a v1 note written in that window is hidden from the team, never exposed).
2. **Once any memo exists, never roll the web back to a version before this change.** The v1 reader shows every row to the team, memos included. If a rollback is unavoidable, first run `update elemental_team_notes set body = '[ซ่อน]' where kind = 'memo'` or delete memos.
3. The bot post (`ELEMENTAL_TEAM_NOTES_POST=1`) needs the migration first; without it the due read fails and logs a code, nothing is posted.

## Quick scale

Five taps, stored as the same 0-100 onsite score as v1 (`elemental_team_onsite_scores`,
one per staff member per team): 10, 30, 50, 70, 90 (`QUICK_SCALE`). An exact
percentage is still under "ใส่เป็นเปอร์เซ็นต์เอง". `stepForScore` maps any
0-100 back to a step (0-20 is 1, 81-100 is 5). The team sees the average, not who gave what.

## Tables

- `elemental_team_notes`: `kind` (`memo` | `team`, default `memo`), `discord_posted_at`.
- `elemental_team_onsite_scores`: unchanged from v1.
- `elemental_team_note_reads` (new): `(hackathon_team_id, user_id, last_read_at)`. The team view upserts it on every open; the dot counts team notes newer than it.

All three: RLS on, service role only, admin-only SELECT policy
(`supabase/tests/elemental/core/security.test.sql` counts the tables).

## Flags

| Flag | Where | Effect |
|---|---|---|
| `ELEMENTAL_TEAM_NOTES_POST=1` | bot env | Posts new team notes (last 12 hours, not yet posted) in each team's own text channel every 2 minutes. Off by default. |
| `ELEMENTAL_TEAM_NOTES_LIVE=1` | bot env | (v1) Adds the notes link to the staff DM when staff join a team voice room. |

## How to test

1. Staff: open `/hackathon/elemental/team-notes/<team id>` signed in with a staff Discord account. Tap a scale step; it highlights. Write one note as ทีมเห็น and one as เฉพาะทีมงาน; the list shows each with its badge and edge.
2. Student on that team: open the same URL. Only the ทีมเห็น note shows, with no staff name.
3. Student: open the team's whiteboard before reading. A small "ความเห็นใหม่จากทีมงาน" pill shows at the bottom; after opening the notes page it is gone on the next check.
4. `pnpm test lib/hackathon/elemental/__tests__/team-notes lib/supabase/__tests__/elemental-team-notes bot/src/elemental/__tests__/teamnotes`.
