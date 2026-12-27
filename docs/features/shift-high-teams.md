# SHIFT High teams, lasso answers and the black hole

Linear PS-343. Every team starts at station 1 together, answers each station on its own
whiteboard, and its ship moves on only when a mentor approves the answer (Big, 21 Dec 2026).

## What people do

| Who | Where | What |
|---|---|---|
| A student | `/shift-high/team` | Makes a team (name, one line on the project). The team's whiteboard is made with it (owned by the maker, named after the team). Copies the invite link for the team's Discord room. Using a board the maker already made is a small secondary option |
| A teammate | `/shift-high/team/join/<token>` | Joins with their own PassionSeed account and becomes an editor of the team board: the invite link is the one way in, no board share link needed. Signed out, the page sends them to log in and back. One team per person, at most 8 per team |
| The team | its whiteboard | The bar at the top names the station and its question. **ส่งคำตอบ** opens the lasso: draw a loop round the answer, the board selects what it caught (shift-click adds or removes), **ส่ง** sends a copy. Sending again replaces an answer still waiting |
| A mentor | `/shift-high/mentor/teams` | Teams in the black hole first, then answers waiting (oldest first) with the station's "cleared" checklist and a drawing of the answer, then every team. **ผ่าน** moves the ship one station on; **ส่งกลับ** needs a note, which the whole team reads on its board and team page |
| The team | `/shift-high/team`, map | Parks its ship in the black hole (หลุมดำ) when stuck or pivoting, with an optional line on what it is stuck on. Approving an answer, or a mentor's **พาออกจากหลุมดำ**, takes it out |

The map (`/shift-high/map`, `/shift-high/skills`) reads the team's station. There is no button to
move the ship any more: a signed-in student without a team sees "ยังไม่มีทีม" with a link to make
one. A team in the black hole is drawn parked in a black hole in its own patch of sky on the right, halfway to the next station, with a dotted line back to its station.

## How it works

| Piece | Where |
|---|---|
| Tables and the two functions | `supabase/migrations/20261221120000_shift_high_teams.sql` |
| Database access | `lib/supabase/shift-high-teams.ts` (service role; callers check who is asking) |
| Pure logic (lasso, answer checks, cleaning) | `lib/shift-high/teams.ts`, tests in `lib/shift-high/__tests__/teams.test.ts` |
| Team and mentor writes | `app/shift-high/team/actions.ts` (server actions) |
| Answer route | `app/api/whiteboards/[id]/submissions/route.ts` (team members only) |
| Answer pictures for mentors | `app/api/shift-high/submissions/[id]/files/route.ts` (mentors only, only the answer's own images) |
| Board bar | `components/whiteboard/shift/TeamAnswerBar.tsx` |
| Pages | `app/shift-high/team/`, `app/shift-high/mentor/teams/`, components in `components/shift/high/team/` |
| Black hole on the map | `BlackHoleDock` in `components/shift/high/map/SkyShip.tsx` |

- **Tables:** `shift_high_teams` (name, project line, board, station 1 to 12, black-hole flag and
  note, invite token), `shift_high_team_members` (one team per person), `shift_high_submissions`
  (team, station, a copy of the lassoed elements, status, reviewer and note). RLS on with no
  policies; anon and authenticated have no grants. `shift_high_map_positions` (the old station per
  person) stays but the map no longer reads it.
- **Submitting** calls `shift_high_submit`, which locks the team row, withdraws an answer still
  waiting and inserts the new one at the team's current station. **Reviewing** calls
  `shift_high_review_submission`, which locks the team row then the answer (the same order, so
  the two never deadlock), refuses a send-back without a note, and on approval moves the ship
  only if the team is still at the answer's station, so two mentors approving at once move it once.
- **The lasso** catches every live element whose middle is inside the loop, then whatever must go
  with it: a note's words (and the note a caught word sits in), the rest of a group, everything in a
  caught frame. Excalidraw 0.18 has no lasso of its own, so the loop is our overlay.
- **Board access:** only the board's owner may attach it, because attaching hands edit rights to
  everyone holding the team's invite link. Attaching,
  and joining a team that has a board, makes every member an editor of the board (viewers are raised;
  owners and editors are left alone). Leaving a team does not remove anyone from the board.
- **Board access follows the team:** joining makes you an editor; leaving takes you off the board,
  and if you owned it, the member who joined earliest becomes the owner. While a board belongs to a
  team, nobody can delete it, and a teammate can't be made a viewer or leave the board alone: the
  API answers 409 (`teamBoardLock` in `lib/supabase/shift-high-teams.ts`). The board owner can still
  remove anyone in Share if they are in the team themselves; that takes the person out of the team
  too and makes a new invite link, so the old one can't bring them back. Any member can also make a new
  invite link (**เปลี่ยนลิงก์ชวน**) so a leaked one stops working.
- **The team's rocket:** one number, `shift_high_teams.ship_seed` (migration
  `20261221130000_shift_high_team_ship.sql`); `lib/shift-high/rocket.ts` turns it into colours for the
  brand rocket. Until a team rolls, or while the column is missing, the team's id picks its look.
  The map's docked ship and "my ship" card use the same colours.
- **The board bar** shows the station's planet and **ดูเพิ่ม**, which opens `/shift-high/map?station=N`
  with that station's sheet open.
- **/shift-high** shows **ไปหน้าทีม** to signed-in viewers in a team (`MyTeamLink`, asking
  `/api/shift-high/my-team` after load, so the page stays static). Payments are not linked to
  accounts, so team membership is the test.
- **Onboarding:** `/shift-high` pages skip the onboard gate in `utils/supabase/proxy.ts`, like
  `/whiteboard`, because SHIFT alumni signed up through SHIFT and never onboarded. A brand-new
  account from an invite link still goes through `/onboard?next=<the link>` after sign-in.

## Safeguarding

Teams are group spaces: every member sees the member list, and a mentor's note goes to the whole
team, never to one student. Names and notes are written by the team or the mentor; nothing else
about a student is stored here.
