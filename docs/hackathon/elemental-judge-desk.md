# Elemental judge desk

The page a judge scores finalists on: `/hackathon/elemental/owner/scores`
(access, storage and the formula are in [elemental-final-scores.md](elemental-final-scores.md)).
Judging day is Fri 11 Dec 2026. Each team pitches live on Google Meet; the
judge has Meet in one half of a laptop screen and this page in the other
(Big, 2026-12-10). So the page is built for a column about 700 px wide, and
works on a phone too.

Try it with made-up teams (local dev and previews only, nothing is saved):
`/hackathon/elemental/owner/scores/demo`, and `?locked=1` for the locked state.

## What the judge sees

1. A sticky bar with every team as its pitch number, in pitch order, each marked
   scored (✓), started (dashed) or not yet, and a "เทียบทุกทีม" button.
2. One team at a time: its number, name, element and hand-in (title, clip and
   prototype links, the description folded after three lines).
3. "โน้ตระหว่างฟัง": a note box above the scores (saved as the staff-only comment).
4. The four criteria. One is open at a time: the 1 to 10 scale with the rubric's
   words for 1, 3 and 5 right under it. Picking a score closes it and opens the
   next one without a score. Closed criteria show the score and what it means.
5. The total out of 100, shown only once all four have a score.
6. Previous and next team. Keys: 1 to 9 and 0 (for 10) score the open criterion, up and down
   pick a criterion, left and right change team.
7. "เทียบทุกทีม": every team the judge has scored, highest total first, with the
   four scores as small bars. Clicking a team goes back to it.

Scores save by themselves half a second after the last tap (a note waits 1.5
seconds after typing stops). A team saves only once all four criteria have a
score, because the save route needs all four. Until then the draft is kept in
this browser, so a reload mid-pitch loses nothing; a draft is dropped if the
saved row changed since it was made (another device, or staff). A save that
fails for a network or server reason tries again by itself (after 10, 20, 40,
then every 60 seconds); the bar shows how many teams failed. Leaving the page
while any complete score is not on the server asks first. The number keys work
on a Thai keyboard too (they go by the physical key).

## Why it looks like this (cognitive science)

| Principle | What it means for judging | What the page does |
|---|---|---|
| Working memory holds only a few things | A long scroll of eight teams and sixteen rubric lists is more than a judge can keep in mind while listening | One team, one open criterion at a time; the sticky bar remembers what is done |
| Offloading memory | Details of a 3-minute pitch fade within minutes, and the judge scores after the pitch ends | A note box sits above the scores, with a prompt to write down what was seen |
| Anchored rating scales | A bare 1 to 5 drifts from judge to judge; scales with words at fixed points agree more | The rubric's three levels (at 1, 5 and 10 since 2026-12-11) sit under the buttons and light up for the score you point at |
| Halo effect | A good impression of one criterion spills into the others | Each criterion is scored on its own, against its own words |
| Working back from a total | A judge who sees the total while scoring tends to adjust scores to a gut total | The total appears only once all four are given |
| Contrast and order effects | A team that pitches after a strong team is scored lower | The line "เทียบกับเกณฑ์ ไม่ใช่เทียบกับทีมก่อนหน้า", and the compare view at the end |
| Recognition over recall | Judges should not have to remember keys or where they are | Keys are listed on the page; every action also has a button |
| Fewer steps, no lost work | A Save button gets forgotten when the next team starts | Saves by itself, shows "บันทึกแล้ว 14:05 น.", warns on leaving |

## Pitch order

Teams follow the order they pitch on Meet. Staff set it on the staff scores
page (`/admin/hackathon/elemental/scores`, section "Pitch order"): one list per
element, moved with up and down, saved at once. It is stored in the bucket as
one file per element, `elemental-owners/_pitch-order-<edition>-<element>.json`
(team ids only, no names, no database change), so staff ordering two elements
at once never overwrite each other. The judge page waits at most 1.5 seconds
for the bucket; if it is slow, teams show in the order staff ticked them. Elements are listed by their judging hour, so an all-teams
judge walks elements in the order they are judged. A finalist staff have not
placed yet goes to the end of its element, in the order it was ticked.

Code: `lib/hackathon/elemental/pitch-order.ts` (pure, tested),
`pitch-order-store.ts`, `judge-desk.ts` (pure helpers, tested) and
`components/hackathon/elemental/owner-kit/judge/`.
