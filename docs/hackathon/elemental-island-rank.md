# Elemental island: rank and the onsite cut

`/hackathon/island` shows each scored team's rank under the level bars and
legend, with a solid cut line after rank 20 (Demo Day at CSII, Sat 12 Dec) and
a dashed "not closed yet" zone for ranks 21 to 30 (10 more teams are picked
after judging on Fri 11 Dec). Linear HAC-118.

## The formula

One function, `rankIslandTeams` in `lib/hackathon/elemental/island-rank.ts`
(tests: `lib/hackathon/elemental/__tests__/island-rank.test.ts`). Change it there.

1. Only teams that at least two staff members or mentors have scored are ranked (`MIN_SCORERS`, Big 2026-12-07: "2 staff"). A team with one score shows as waiting.
2. Higher average staff score first (`elemental_team_onsite_scores`, 0-100, set on the team notes page).
3. Same average: more filled board evidence columns first (`counted`, 0-7, the tree stage).
4. Still equal: the same rank (1, 2, 2, 4), listed by plot number.

Zones (`zoneFor`): 1-20 `onsite`, 21-30 `open`, the rest `rest`. A tie at 20 or
30 keeps its rank, so a zone can hold a team or two more.

Why this formula: nothing in Linear HAC-107 (judging) set a rank, and the
`feat/elemental-board-story-rank` work (PR #534) ranks a different
leaderboard by IG Story approval order. This was the HAC-118 brief's default.

## What the public sees

- Ranks 1-30: rank, project name, element. Below 30: only how many teams, never their names.
- Teams nobody has scored: a count ("ยังรอทีมงานให้คะแนน").
- A signed-in student sees their own team's rank wherever it is, and their row is outlined.
- The cut line shows only once a team sits below rank 20. The top zone says "ตอนนี้" (right now): nothing is final until judging. A line under the ranking says every prize is decided by online judging.
- `?screen=1` lays the rows out in two columns on wide screens.
- Scores are read a page of 1,000 at a time (PostgREST's cap), and a slot only counts when it still holds the same project as the island read.
- Never a score, a note, a staff name or a staff id. `getElementalIslandRanking`
  (`lib/supabase/elemental-island-rank.ts`) returns slots and ranks only.

## Data

`getElementalIslandRanking(island)` reads, with the service role, `elemental_teams`
(slot → `hackathon_team_id`, live teams of the edition) and
`elemental_team_onsite_scores` for those teams. Any error returns null and the
page shows the island without the ranking. No migration.

## Files

- `components/hackathon/elemental/island/ranking/IslandRanking.tsx` and `ranking.module.css` (own CSS file, so it stays out of `island.module.css`)
- Mounted in `ElementalIslandView.tsx` after the legend; `app/hackathon/island/page.tsx` passes `ranking`.

## How to test

1. Open `/hackathon/island`. Below the legend: "อันดับตอนนี้", the plain explanation, ranks 1-20, the cut line, ranks 21-30 dashed.
2. With no staff scores yet you see "ทีมงานยังไม่ได้ให้คะแนนทีมไหน". Score a team on `/hackathon/elemental/team-notes/<team id>` as staff and reload.
3. `pnpm test lib/hackathon/elemental/__tests__/island-rank components/hackathon/elemental/island`.
