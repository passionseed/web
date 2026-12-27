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
  shows one way only: where the team came from, where it is, and dashes to where this loop goes next, with the same in
  words above. Every older line at once was a tangle (Big: "so messy lol", "show the trajectory so we know how we are
  gonna move from what planet to what planet"); older loops are in the log. How often a planet was used is in the list.
- **Flying in depth** (Big: "when moving follow the rocket so the stars should change size like we are going in depth"):
  each planet has a `depth`, so the map is one view of a real space. `voyageFlight.ts` works out every frame before a
  flight; `Flight.tsx` draws them on a canvas. It flies when a loop begins (to its first planet), when it ends (on to its
  last), from "บินดูเส้นทาง" on the map (the whole way), and the camera pulls back through it from the home sky to the map.
  The way is one smooth curve (`voyagePath.ts`) that swings round each planet and ends flying straight at the last one.
  **The rocket always points along that curve** (Big: "it facing weirdly"), and the dashes are drawn on it. Keeping the
  planet and its name in the picture is the camera's job alone: it sits above the rocket's back, so the way ahead is up the
  screen. Every flight can be skipped. With reduced motion nothing flies.
- `near-*.webp` are the planets at twice the size, loaded only for a flight (`render-voyage.py near`).
- To check after a colour change: text contrast on the map and the landing screen (8:1 or better on 27 Dec, at 390 px).

## What the real version needs (listed, not run)

New tables, all with RLS on and service role only. Nothing existing changes: `station`, old answers and the live map stay.

1. `shift_high_loops`: team, number, question, why, way, planets (1 to 3), guess, circle, role (never a name), day,
   what they did, what the team thinks now, opened and closed times. At most one open loop a team.
2. `shift_high_loop_captains`: loop and student account.
   Also on a loop: which mentor said yes to a first meeting, and when. On a team: what it knew before loop 1.
3. `shift_high_loop_replies`: loop, mentor account, text, time.
4. Two functions, to open and to close a loop. Closing is refused without a result, on the server.
5. The black hole uses the columns teams already have (`danger_since`, `danger_note`).
6. If wanted, from #814: which mentors look after a team, and the check of a place.

Free text can hold a real person's name even when the page asks for a role, so the real version needs a way for staff
to edit or remove a line.

## Open questions

- The checks on planets 1, 5 and 6 still say 5 people. They are shown as "when you know this well", over many loops.
- What evidence goes with a loop: the preview keeps words only. The real version could attach pieces of the team board.
- Where loop 1 comes from if week 1 runs on team boards: someone types it in on Sat 9 January.
