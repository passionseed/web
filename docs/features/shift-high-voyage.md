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
| A planet lights when a finished loop used it, and gets brighter up to three times | `glowOf` in `lib/shift-high/voyage.ts` |
| What closes a loop, and what to say when it stays open | `RESULTS`, `NO_RESULTS`, `NOT_YET`, `closeLoop` |
| Coming back to a planet asks for a further step, not the same one | `deeper` on each planet |
| The log has three lines a loop: we guessed, they did (or told), so now we think | `LoopEntry.tsx` |
| Nothing waits for a mentor. A mentor answers the loop in one line; there is no pass or fail | `MentorBrief.tsx` |
| Mentors see stuck teams first, then teams gone quiet after their day, then finished loops nobody answered | `mentorList` |
| A team leaves the black hole when it says so, or by closing a loop | `leaveHole`, `closeLoop` |

Who has not been captain comes first in the list and a mentor sees who is left. It is not forced, so a team can go on
when someone is away.

**Who to talk to.** The choices are ours and the same for every team, because they are the safety rule. From loop 2 the
people in the team's own log come first, one tap to go back. The rules sit in one closed row with the two that matter
most in view, and the loop page offers a first sentence to say: the row of warning icons made talking to people look
scary (Big, 27 Dec).

**Safety.** A team can only pick people at home, at school or known by the family; there is no fourth choice. Home and
school need no check. Any other place still waits for the adult who checks places, who has no name yet. The preview
says so but does not hold the team back; the real version must.

## What the real version needs (listed, not run)

New tables, all with RLS on and service role only. Nothing existing changes: `station`, old answers and the live map stay.

1. `shift_high_loops`: team, number, question, why, way, planets (1 to 3), guess, circle, role (never a name), day,
   what they did, what the team thinks now, opened and closed times. At most one open loop a team.
2. `shift_high_loop_captains`: loop and student account.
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
