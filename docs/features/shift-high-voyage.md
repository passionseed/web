# SHIFT High as a voyage (preview)

Linear PS-343. Big, 27 Dec 2026: loops are how a team learns, planets are what it learns. "A voyage, keep doing, keep
learning, each time getting better." Made-up teams, pull request previews only (`/shift-high/voyage`). Nothing is
saved and no real team is read. The live 12-station map is untouched.

## What Big agreed

- The 7 planets and their content stay (#802, #806). They are knowledge to use, not steps to pass.
- Loop 1 is picked for the team: planets 1, 3 and 5. After that each team picks its own loop and planets.
- The project never ends. Demo Day (6 Feb) is a stop on the way.
- Every student is captain once. Two may share a loop in a bigger team. The captain picks the question and talks to the
  real person, with a teammate there.

## The loop (Big confirmed it on 27 Dec; the Thai is still a draft)

All the words are in `lib/content/shift-high/voyage.ts`; the four questions are word for word from the class guide for
Sat 9 January.

- A loop starts with what the team is still guessing, then the cheapest way to find out: ask, watch or build (`WAYS`).
  A loop never has to build anything. Loop 1 is a "build" loop: someone tries a rough thing.
- Four questions to think with (`PROMPTS`). They are no checklist: no order, no gate, and "we don't know yet" is an
  answer. To start its next loop a team answers "which are we still guessing, and which would sink us if we are
  wrong?" and says why.
- A loop closes only with the result of what the team chose to do. An older story, praise, or nobody met keep it open.
  Something that broke, or that nobody used, is a result.
- A team flies as many loops as it needs. There is no last loop, and no loop is tied to a date.

## Draft rules, each easy to change

| Rule | Where |
|---|---|
| Loop 1's question and planets, 1 to 3 planets a loop, pairs from 4 people | top of `lib/content/shift-high/voyage.ts` |
| A planet counts as used once a finished loop used it. Its name then says in how many, and it sits beside the way flown | `usedIn`, `sceneOf` |
| What closes a loop, and what to say when it stays open | `RESULTS`, `NO_RESULTS`, `NOT_YET`, `closeLoop` |
| Coming back to a planet asks for a further step, not the same one | `deeper` on each planet |
| The log has three lines a loop: we guessed, they did (or told), so now we think | `LoopEntry.tsx` |
| Nothing waits for a mentor. A mentor answers the loop in one line; there is no pass or fail | `MentorBrief.tsx` |
| Mentors see stuck teams first, then teams gone quiet after their day, then finished loops nobody answered | `mentorList` |
| A team leaves the black hole when it says so, or by closing a loop | `leaveHole`, `closeLoop` |

Who has not been captain comes first in the list and a mentor sees who is left. It is not forced, so a team can go on
when someone is away.

**Real people first.** Big, 27 Dec: "real people yes! not just their inner circle. expose to real world". This replaces
the older rule that students only talk to people at home, at school or known by the family. A team picks someone who
meets the problem at work, a post in a group, or someone close, in that order. People it has already met come first.

**How it stays safe** (`VOYAGE_SAFETY`; the lines are drafts). The rules say how to do it, in one closed row with the
two that matter most in view.

- A first meeting with someone at work waits for the team's own mentor to say yes. A new person or a new day needs a
  new yes. That this is the mentor's job is our pick, not yet Big's. The preview says "wait" but does not stop a team
  from reporting a meeting; the real version should also tell staff when one happened without a yes.
- Meetings are where the person works, in opening hours, with a teammate, and with home told. Never their home or car.
- Someone who works inside another person's home, as many carers do, is met on a group video call or at a care centre.
- Teams on health or care ask about the carer's work, never about an illness, and write down no name, illness or
  medicine. The carer tries the thing, never the patient. No treatment advice.
- The lines match the class guide's safety rules 2 and 4 (27 Dec).
- A post is answered in the comments, or in a group chat with a mentor in it. No personal numbers, and nobody from a
  post is met without the mentor's yes.
- The preview has no way to say no except in the reply.

**Who, then when, then the guess** (Big, 27 Dec). The guess is about the person just chosen, and closing the loop shows it
right above "เขาทำอะไร". It is fixed once the team taps "ไปเจอมาแล้ว" (`haveMet`), so the log can compare it with
what happened; going to someone else asks for a new guess. The real version must refuse the change on the server too. The day is one week in a row with class nights marked. "ยังไม่ได้นัด" lets a team fly while it
waits for an answer; such a loop asks for no yes and is never called quiet, so the real version should remind the team
after a few days (it needs the time the loop was opened).

**Teams that are ahead.** A team that met real people before it came to us writes what the one who taught it most
showed it, skips our loop 1 and picks its own. That entry sits above loop 1 in the log and counts as no loop.

## The stops (PS-365, agreed by Big and Angpao on 27 and 28 Dec)

"Each one should stop and show data" (Big). All the words and the 9 skills are in `lib/content/shift-high/voyage-skills.ts`.

- **Taking off** ("ออกบิน", and "บินดูเส้นทาง" while a loop is open or loop 1 is waiting): the ship stops at each planet
  of the loop and waits for a tap. The card has two things: the skill, and one thing to try (been there: a harder one).
  Behind "อ่านเพิ่ม": what the skill is and why, both levels, what a mentor asks, the lessons, and for a team that has been
  there what a mentor saw and how it went last time. After the last stop, the home sky.
- **Coming back** ("บินต่อ" after a loop closes): one stop, at the last planet: what we guessed and what they did. Behind
  "อ่านเพิ่ม" the whole loop, with how many real people the team has met and what a mentor wrote. The button opens the next loop's question. "บินดูเส้นทาง" ends in
  the same stop while no loop is open; there "ข้าม" returns to the map.
- Both are one page, `/fly`, so Back and a reload work. On the map "บินดูเส้นทาง" is a link to it, so a tap works before the
  page's code has loaded. "ข้าม" goes home from everywhere else. With reduced motion only the
  still pictures are shown, one tap apart. A keyboard goes on with Enter.
- **Levels:** two a skill, done on a first visit (`first`) and when coming back (`deeper`). Only a mentor gives one, in the
  reply to a finished loop: to one or more students, for a skill of that loop, with a line on what they saw. No points.
  A flight shows the highest level in the team and never waits for one.
- **People met:** one number when a loop closes, never who. Going back to someone counts again. For the team alone, never
  compared. A person met before it came to us counts as one.
- Two skills belong to every loop (`EVERY_LOOP`). A mentor can give them after any loop; students see them under the list
  of all planets.
- **At a stop the camera sees the rocket exactly from the side,** nose up, right below its planet (`stopView`). The ship
  brakes on its path and goes on along it (`haltAt`, `paceOf`), so it never turns on the spot.
- The mentor side says "ติดอยู่", "นำทีม" and "กำลังทำอยู่" instead of our black hole, captain and flying.

## How it looks

Big, 27 Dec: "a bit far away, more cinematic, like Denis Villeneuve"; "use realistics"; "B+A is nice, i like a more";
"we don't need to totally change everything, I like some parts of the old ones".

- **The map (A):** one huge world below, the loop's other planets near, the rest far off, and the old rocket, small. One
  muted colour a stretch: each finished loop moves the team on to the next (`STRETCHES`).
- **A loop closes (B):** a still, hazy screen with what the team thinks now (`Landed.tsx`), then the map in its new colour.
- **Question screens:** the same layout, in grey fog. Rocket, type, white button and icons are the old ones. That these
  are the parts Big likes is our reading.
- Every colour is in `lib/shift-high/voyageScene.ts`, with where things hang in the sky. The planets are drawn in the same
  colours by `scripts/shift-high/render-voyage.py`: noise on a sphere and one light, no photos, film stills or generated
  images. 111 files, 3.7 MB in all; a page loads one world and the small planets it shows.
- The camera moves deeper once after each finished loop (about 4 seconds), then stays. With reduced motion nothing moves.
- Near planets and the giant can be tapped. All seven are in "ดาวทั้งหมด".
- **The whole map** ("ดาวทั้งหมด"; Big, 27 Dec: "i want to view map with all stars too"): `StarMap.tsx`, places in
  `lib/shift-high/voyageMap.ts`. Every planet keeps its place and size for every team, with no order and no number. The map
  shows one way only: where the team came from, where it is, and dots to where this loop goes next, with the same in
  words above. Every older line at once was a tangle (Big: "so messy lol", "show the trajectory so we know how we are
  gonna move from what planet to what planet"); older loops are in the log.
  It is seen from high above, all on one screen (Big, 28 Dec: "bird's eye view. See your progress in the whole"): where
  the team has been is in full light with its number of loops, the rest is a dark globe with a ring round it, clearer
  when this loop goes there. The line above says how far the team has come, never "5 of 7": planets are not a checklist.
  One goes to a planet, one does not use it: "ไปมาแล้ว 2 รอบ", "ยังไม่เคยไป".
- **Flying in depth** (Big: "when moving follow the rocket so the stars should change size like we are going in depth"):
  the flight looks at the same flat map from behind and above the rocket, so the next planet grows from far off.
  `voyageFlight.ts` works out every frame before a flight; `Flight.tsx` draws them on a canvas. It flies when a loop begins
  and when it ends (with stops, above), from "บินดูเส้นทาง" on the map (with the same stops), and the camera pulls back
  through it from the home sky to the map. Every flight can be skipped. With reduced motion nothing flies.
- **It has to move** (Big, 28 Dec: "Too little movement"): the next planet is a far light as the ship leaves, nine
  times further off than when it is there, and rushes up in the last third ("More distance, but more speed"); most legs
  take 3 to 4.5 seconds. The last planet slides past close to us, stars stream by at three depths, and the ship pushes
  off, cruises and brakes.
- **At a planet the camera goes close** (Big, 28 Dec: "When at the planet go closer"): it is as wide as the screen when the
  ship arrives, and over 8 seconds the camera pushes in until its edge runs across the picture (`pushIn` in `Flight.tsx`,
  `stopOn` for the sizes). A globe that large would cover the ship, so `globesOf` in `voyageFlight.ts` keeps its edge off
  the ship: leaving, the ship follows a huge curve that then falls behind. The planet's name is in the words. A
  stop is never a still picture: the ship floats, the stars drift and the planet's ground turns under a light that stays
  (`voyageGlobe.ts`, from the unrolled grounds `spin-*.webp`, drawn by `render-voyage.py spin`). It is drawn at half rate
  there, and not at all in a hidden tab or under อ่านเพิ่ม. The numbers to turn are at the top of `voyageFlight.ts`; the
  drawing is in `flightPaint.ts`.
- **อ่านเพิ่ม** (Big, 28 Dec: "Have a button to read more detail"): `ReadMore.tsx` opens the whole story over a stop and
  closes back to it with its button, Back or Esc. What a skill is, why, and what a mentor asks come from the live skills
  page (`voyage-about.ts`). "กลับไปหาคนเดิม" has none of the three until Big writes them. It is a picture first (Big, 28
  Dec: "not just wall of text, do infographic"): each skill has its own (`SkillPicture.tsx`, words in
  `voyage-pictures.ts`), then the planet comes nearer from level to level (`Story.tsx`), people are counted as people, and
  a mentor's question is in a bubble. The full sentences and the steps are folded.
- **One line** (Big, 28 Dec: "the rocket trajectory line is still bad"): the map draws and the ship flies the same curve
  (`voyageRoute.ts`): a string pulled round every planet of the loop, then rounded off and pushed away from planets and
  names. The rocket points exactly along it, and the camera stands off and turns slowly by itself. The dots end beside the
  next planet; dots and tail are never drawn on a planet, on the name in sight or on the words at the foot.
- On which side to pass each planet is worked out beforehand for all 456 ways a loop can go, in `voyageChoices.ts`. After
  changing a planet's place or size, or anything in `voyageRoute.ts`, run `scripts/shift-high/voyage-ways.ts` (about
  4 minutes). On the map a name stands under its planet, or on another side when the line needs that room
  (`voyageNames.ts`).
- `near-*.webp` are the planets at twice the size, loaded only for a flight (`render-voyage.py near`).
- To check after a colour change: text contrast on the map and the landing screen (8:1 or better on 27 Dec, at 390 px).

## What the real version needs (listed, not run)

New tables, all with RLS on and service role only. Nothing existing changes: `station`, old answers and the live map stay.

1. `shift_high_loops`: team, number, question, why, way, planets (1 to 3), guess, circle, role (never a name), day,
   what they did, what the team thinks now, opened and closed times. At most one open loop a team.
2. `shift_high_loop_captains`: loop and student account.
   Also on a loop: which mentor said yes to a first meeting, and when. On a team: what it knew before loop 1.
   And how many people it met, a number from 1 to 99.
3. `shift_high_loop_replies`: loop, mentor account, text (may be empty when a level comes with it), time.
   Levels need no new table: `shift_high_skill_grants` already keeps student, skill id, level, what the mentor saw and who
   gave it. It needs one new column, the reply it came with (may be empty), and two new skill ids in code (`go-back`,
   `help-a-team`). Its rule of one live grant a student, skill and level stays: a second sighting at the same level is
   only a reply. The server checks that the student is in the team and that the skill belongs to the loop.
   Two things to decide first: today only the student and mentors see a level (`tree_visibility`), and a stop shows it to
   the whole team; and what becomes of levels 3 to 5 and of the 11 skills that are not in the nine. The live skills page
   and mentor page still list all 20 and are not changed here.
4. Two functions, to open and to close a loop. Closing is refused without a result, on the server.
5. The black hole uses the columns teams already have (`danger_since`, `danger_note`).
6. If wanted, from #814: which mentors look after a team, and the check of a place.

Free text can hold a real person's name even when the page asks for a role, so the real version needs a way for staff
to edit or remove a line.

## Open questions

- The checks on planets 1, 5 and 6 still say 5 people. They are shown as "when you know this well", over many loops.
- What evidence goes with a loop: the preview keeps words only. The real version could attach pieces of the team board.
- Where loop 1 comes from if week 1 runs on team boards: someone types it in on Sat 9 January.
