# SHIFT High: 7 stops instead of 12 stations (proposal)

Linear PS-343. Big asked to see it first (22 Dec 2026: "go 7, show me the preview first").
**Nothing here has run.** The live map, teams, answers and skills still use the 12 stations in
`lib/content/shift-high/stations.ts`.

- Preview: `/shift-high/map/seven` on a pull request preview or local dev. 404 on production and
  staging (`demoPagesAllowed`). It shows a made-up team and reads no session and no database.
- The panel's states: `?work=empty|working|sent&stop=3`. The made-up board it opens:
  `/shift-high/map/seven/board?work=working&stop=3`, with `&canvas=3` for the optional canvas.
- Behind the ship the map says only what was recorded: sent, tried by someone, or seen by a mentor
  (`StopRecord`). The tick means a mentor has looked. Sending never ticks the two checks.
- Lesson links go to www.passionseed.org on purpose: `ELEMENTAL_LESSONS` is off on previews, so the
  same address there says the page is not found.
- Content: `lib/content/shift-high/stops.ts`. All Thai there is a draft for Big.

## Which old station goes where

"Proves" compares the old station's checks with the new stop's two checks.

| New stop | Old stations | What an old approval already proves | What it does not prove |
|---|---|---|---|
| 1. Who has it worst | 1, 2 | Station 1: quotes from 5 people, the problem in one sentence | That the sentence says who has it worst. Station 2 asks about groups, so an approved 2 covers it |
| 2. Continue or change | 3, 4 | Station 3: what people do today and what it costs them | The decision to continue, shrink or drop. Neither old station asks for it |
| 3. What we do for them | 5 | The one-sentence promise, and a test with real people | Nothing |
| 4. Does it open and work | 9 | A link an outsider finishes the main task on | Nothing |
| 5. What happens when people use it | 8, 9 | Station 9: people tried it and the team fixed something | That it was 5 people, watched |
| 6. Does anyone come back | none | Nothing: this stop is new | Both checks |
| 7. Tell it in 3 minutes | 12 | A 3-minute story with the real thing open | The one thing the team got wrong. The clear ask is covered: old 12 asks for it too |

Not stops: 6, 7 and 11 are bonus stations, 10 becomes one step of the
weekly loop (show one real person, write down what they did, fix one thing). Answers already approved there stay
in the team's history. They do not hold a team back or move it forward.

## Where an existing team lands

Walk the stops in order. A team lands on the first stop it has not passed. Two rules are possible:

- **By content (recommended).** A stop is passed when the team's approved answers cover both new
  checks: stop 1 needs old 1, plus a mentor confirming that the answer says who has it worst (or an
  approved old 2); stop 3 needs old 5; stop 4 needs old 9. Stops 2, 5, 6 and 7 are never
  passed by old answers alone, because each has a check no old station asked for. A mentor can
  still move a team past them by hand.
- **Strict.** A stop is passed only when every old station merged into it was approved (1 and 2 for
  stop 1). It is simpler to explain, but a team approved at station 1 would do stop 1 again
  even when its answer already says who has the problem worst.

Under both rules:

- Read **approved answers**, not `shift_high_teams.station`. A mentor can move a ship by hand
  (`setTeamStation`), so the ship's station alone does not show what was approved.
- Compare the result with where a mentor has put the ship, and settle any difference by hand.
- Recalculate on the day of the switch. Teams keep moving until then.

### Answers

| Status | What happens |
|---|---|
| approved, returned, withdrawn | Kept as they are, under their old station number, as history |
| pending | A mentor reviews it **before** the switch. A team may have old 1 and old 2 waiting at once; both belong to stop 1, and only one answer per team and stop may wait |

### Skills

Grants name a skill and a level (`shift_high_skill_grants.skill_id`, `level`) and never a station,
so every granted level survives. What needs changing is where the map draws each skill:
`Skill.stations` in `skills.ts` holds old numbers. Add a `stops` list beside it. Skills whose only
stations are bonus or habit (business-model partly, beachhead, numbers, ownership, feedback,
team-gap) then sit under those.

## What the real switch needs

**Do not reuse the `station` column for stops.** The numbers 1 to 7 mean different things on the two
maps, so a saved "3" would become ambiguous. Add new columns and leave the old ones alone.

Database, one additive migration (needs Big's go):

1. `shift_high_teams.stop smallint null check (stop between 1 and 7)` and `green_since timestamptz null`.
2. `shift_high_submissions.stop smallint null check (stop between 1 and 7)`, and a text column with a
   length check for the sticky note. `station` is `not null` there, so it must become nullable, or new
   answers need a legacy value.
3. A partial unique index on `(team_id, stop) where status = 'pending' and stop is not null`. The
   existing `(team_id, station)` index stays for old rows.
4. `shift_high_submit`: a version that takes a stop. Both current versions check against
   `shift_high_teams.station`.
5. `shift_high_review_submission`: it moves the ship with `least(station + 1, 12)`. It needs a stop
   version that ends at 7 and lets the mentor set the green mark at stop 6.
6. The one-time landing update, run after mentors clear the pending answers.

The existing `between 1 and 12` checks on `shift_high_teams`, `shift_high_submissions` and
`shift_high_map_positions` can stay.

Code that assumes 12 stations:

- `LAST_STATION` in `lib/shift-high/teams.ts` and `lib/shift-high/teamShips.ts`; `isValidStation` in
  `teams.ts` and `progress.ts`; the `?station=` check in `app/shift-high/map/page.tsx`
- `lib/supabase/shift-high-teams.ts`, `app/api/whiteboards/[id]/submissions/route.ts`,
  `app/shift-high/team/actions.ts` (they read and write `station`)
- Board: `components/whiteboard/shift/TeamAnswerBar.tsx`, `StationDrawer.tsx`
- Map: `SkyMap`, `SkyScene`, `SkySheet`, `lib/shift-high/sky.ts`, `reach.ts` (zones), `belts.ts`
- Mentor and team pages: `mentor/teams`, `TeamRowControls`, `TeamView` ("ผ่านครบ 12 สถานีแล้ว"), `MentorStation`
- `/me` (#805): the SHIFT High card says "สถานี X จาก 12" and draws 12 steps
- Words: `intro.ts` ("12 สถานี"), `curriculum/outline.ts`, `CORE_SKILLS`
- The Discord bot (`bot/src/elemental/features/shifthigh.ts`) reads `STATIONS` and the old per-person
  `shift_high_map_positions`, not the team's station. Bot releases are separate from the website
- #800 (tools and AI for the old stations) and #801 (team page) must be reworked for stops

## The stop panel and the board

A stop's panel has no answer form. It shows what to do now and a picture of the team's area for that
stop, and its main button opens the board there. The team answers on the board in any form and sends
with the lasso that is live today (`TeamAnswerBar`). The canvas is optional. Each member can add
one note, "what I thought at first, what changed my mind", and the whole team sees every note.

In the preview all of it is acted out: `StopArea` draws made-up pieces (`lib/shift-high/stopWorkSample.ts`),
the board page is not the real whiteboard, the loop draws itself, and a typed note is not saved.

### Finding a stop's area on a real board

Boards have no stop areas today: a team draws anywhere and lassoes. Proposal, with no new table:

- An area is an Excalidraw frame with `customData.shiftStop = n`. Find it by that tag, never by its
  name or position, so a team can move or rename it. If a copied frame leaves two, use the older one.
- Create it when a member first opens a stop, to the right of everything on the board, as
  `insertProjectCanvas` does for SHIFT canvases. Two members can open it at once, so its element id must be
  derived from the board and the stop: both browsers then make the same element.
- Open it with `/whiteboard/<id>?focus=<frame id>`. That link works today and fits a frame to the screen.
- What is in it: the elements whose `frameId` is that frame. The server already records who made each one
  (`customData.createdBy`), so the owner's letter needs nothing new.
- The picture: the panel needs those elements, read on the server after checking that the viewer is in
  the team. Draw them with Excalidraw's `exportToSvg`, loaded only when a panel opens because it is
  heavy on a phone, or save a small picture when the board saves.
- The canvas: a group of elements in that frame tagged `customData.shiftCanvas = n`, placed once.
  Removing it must leave alone anything a teammate wrote on it.

### The 3 teams' existing boards

Never move or retag what is already there. A new area is added to the right of the old work, and old
answers stay in the trail from their saved copies (`shift_high_submissions.elements`). A team can drag
old notes into the area. The lasso keeps working anywhere on the board, so a team that ignores the areas
can still send. Its panel picture then falls back to the last answer it sent. Check the number of teams
and their boards again on the day.

### Where member notes live

Recommended: on the board, as notes in the area tagged `customData.shiftMind = n`, with `createdBy` as the
member. No migration, the team sees them where it works, and a lasso sends them with the answer, so the
mentor sees what was sent. The one-note-per-member rule is then only a convention, and a teammate can
edit another's note, as with anything on the board.

The other way is a table `shift_high_stop_notes (team_id, stop, user_id, first, now)` with RLS and one row
per member and stop. It enforces one note each and is easy to list, but needs a migration, a second
place to write, and its own rule for what a mentor sees. It is only worth it if notes must be counted.

Either way the notes replace the text column for the sticky note proposed above in "What the real switch
needs". Tell students before they write that the team sees the note, and mentors see it once sent.

## Risks to settle first

- **Stop 6 takes a week by design.** A team may work one stop ahead only after sending its answer, so
  it would sit idle at stop 6 for 7 days. Let teams open stop 7 while they wait.
- **Demo Day is 6 February.** The latest day to finish stop 5 is about 29 January, or stop 6 cannot
  be done in time.
