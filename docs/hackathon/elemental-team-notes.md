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

- **memo** (`เฉพาะทีมงาน`): staff and mentors only, kept in its own table `elemental_team_memos`. Never shown to a student.
- **team** (`ทีมเห็น`): kept in `elemental_team_notes` (where every v1 note already was, all team-visible). The team reads it on the notes page, gets the whiteboard pill, and (when the flag is on) a post in its Discord channel.

The writer must pick one (`parseNoteKind`; the form has no default, memo is listed first, and the
submit button changes to "บันทึกเป็นโน้ตเฉพาะทีมงาน" or "ส่งให้ทีมอ่าน" with CSS `:has()`). On screen a
memo has a dashed edge and a team note a solid one. Staff can delete their own notes; a team
note deleted within 2 minutes never reaches Discord (the bot waits 2 minutes).

Why a separate table, not a `kind` column: PR previews (`pr-<n>.passionseed.org`) and
production share one database, and old code reads every row of `elemental_team_notes`
for the team. With memos in another table, no deploy order, rollback or preview can
show a memo to a student. Only `lib/supabase/elemental-team-notes.ts` names
`elemental_team_memos`, and only the staff branch of `loadTeamNotes` reads it.

Tests: `lib/hackathon/elemental/__tests__/team-notes-memo-leak.test.ts` (migration,
publications, which files name the memo table, the unread path never touches it),
`lib/supabase/__tests__/elemental-team-notes.test.ts` (the team view never queries the memo
table; unread counts honour team and user), `bot/src/elemental/__tests__/teamnotes.test.ts`.

## Rollout order

Apply the migration before deploying the web (the v2 page reads `elemental_team_memos`
and shows its "can't load" notice without it). Either order is safe for privacy: memos
are never in a table old code shows to students. The bot post needs the migration first;
without it the due read fails and logs a code, nothing is posted.

## Quick scale

Five taps, stored as the same 0-100 onsite score as v1 (`elemental_team_onsite_scores`,
one per staff member per team): 10, 30, 50, 70, 90 (`QUICK_SCALE`). An exact
percentage is still under "ใส่เป็นเปอร์เซ็นต์เอง". `stepForScore` maps any
0-100 back to a step (0-20 is 1, 81-100 is 5). The team sees the average, not who gave what.

## Tables

- `elemental_team_notes`: team notes, plus `discord_posted_at` (v2).
- `elemental_team_memos` (new): staff-only memos, same columns as v1 notes.
- `elemental_team_onsite_scores`: unchanged from v1.
- `elemental_team_note_reads` (new): `(hackathon_team_id, user_id, last_read_at)`. The team view moves it forward to the newest note it showed (never back); the pill counts team notes newer than it. The unread check uses the student's paid sign-up only, no Discord call.

All four: RLS on, service role only, admin-only SELECT policy
(`supabase/tests/elemental/core/security.test.sql` counts the tables).

## Flags

| Flag | Where | Effect |
|---|---|---|
| `ELEMENTAL_TEAM_NOTES_POST=1` | bot env | Every 2 minutes, posts team notes that are at least 2 minutes old, not yet posted, and written after the bot switched the post on (less 30 minutes), in each team's own text channel; each is marked right after its post. Off by default. |
| `ELEMENTAL_TEAM_NOTES_LIVE=1` | bot env | (v1) Adds the notes link to the staff DM when staff join a team voice room. |

## How to test

1. Staff: open `/hackathon/elemental/team-notes/<team id>` signed in with a staff Discord account. Tap a scale step; it highlights. Write one note as ทีมเห็น and one as เฉพาะทีมงาน; the list shows each with its badge and edge.
2. Student on that team: open the same URL. Only the ทีมเห็น note shows, with no staff name.
3. Student: open the team's whiteboard before reading. A small "ความเห็นใหม่จากทีมงาน" pill shows just above the bottom toolbar; after opening the notes page it is gone on the next check.
4. `pnpm test lib/hackathon/elemental/__tests__/team-notes lib/supabase/__tests__/elemental-team-notes bot/src/elemental/__tests__/teamnotes`.
