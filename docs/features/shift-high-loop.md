# SHIFT High loop: work, send, talk, note (preview)

Linear PS-343. A clickable preview with made-up teams at `/shift-high/loop`, on pull request previews
and local dev only. Production and staging show the "not found" page (`demoPagesAllowed`; the status
code is still 200, as for every demo page here, because `app/loading.tsx` starts the reply first). **Nothing in "The real version" below has been
built or run.** All Thai is a draft for Big.

Goal: a mentor who has never met a team reads one page for 3 minutes and can say where the team is
and what it needs. A student opens the team page and knows what to do next within 10 seconds.

## The loop

| Step | Page | Rule |
|---|---|---|
| Team page | `/shift-high/loop` | One thing to do now, one main button (`nextStep`). The mentor's note sets the one thing; the team may replace it |
| Learn | `/shift-high/loop/stop/<n>` | What to do now, the way to the board, then how. The helper sheet, self-check and ถาม AI wait behind ติดอยู่? |
| Board | `/shift-high/loop/board` | A stand-in for the real whiteboard: read it, add a note, go and send |
| Send | `/shift-high/loop/send` | Was the last one thing done, circled work, who it is for, what changed our mind, what help we want. Then the page the mentor will read, before the last tap |
| Foundation | `/shift-high/loop/foundation` | How solid each block is, by its evidence, and the riskiest one |
| Book | `/shift-high/loop/book` | Next free 19:00 first; on Mon, Wed and Sat the talk happens during the session |
| Queue | `/shift-high/loop/mentor` | Black hole first, then talks by time, then unanswered work |
| Brief | `/shift-high/loop/mentor/<team>` | What the team needs, where it is, its latest work, how to judge both checks, the last note |
| Note | on the brief | The class sheets' lines: saw, not seen yet, one question, then the one thing the team chose and the day. There is no private note |

Rules live in `lib/shift-high/loop.ts`:

- **Moving on.** A team moves on when it sends. `APPROVAL_STOPS = [7]` lists the stops that wait for a
  mentor. Big has not decided this yet; listing all seven makes every stop wait.
- **One order at a time.** The card gives the only "do this now". An agreed repair (a one thing tied to an
  earlier block) stays there through sending and booking, until a mentor's note or a swap by the team.
  The block under the card says why; it never gives a second order.
- **The board before sending.** The card's button opens the board until there is a note on it that no mentor
  has been sent (`hasNewWork`); then it sends.
- **A repair counts only what was agreed** (`repairOf`). The stop page says what the team has and what this
  round adds, and folds the stop's own numbers away.
- **One safety rule.** `lib/content/shift-high/safety.ts` holds who students may meet and what to do when one
  student turns up. Stops, the coach prompt, booking and the mentor's page all read it. It changes only when
  Big names the adult who checks places.
- **The record says only what was written down.** `stopRecord` tells sent, tried and seen apart, in words. A
  mentor looking does not mean anyone tried it, and there are no progress dots: the ship moving is not progress.
- **Could not is not did not want to.** `Reaction` "cant" points at the product, never at the roots, and the page
  repeats the team's own words about what people did (`resultLine`).
- **Nobody tried it yet.** From stop 3 on (`FIRST_TRY`) the form asks how people took it. If someone did, one question
  covers what they did and what the team had not expected. If nobody has tried
  it, it asks what the team will test, with whom and when (`Send.plan`), never what changed its mind. At stops
  1 and 2 there is nothing to try, so it does not ask.
- **Nothing typed is lost.** Half-written forms are kept with the story (`useDraft`). An empty send shows every
  gap at once, each beside its field.
- **The ship never goes back.** Work that fixes an earlier block is filed under that block's stop
  (`workStop`) and the ship stays where it is. Nothing sent earlier is changed.
- **One unread piece of work at a time.** A team sends again after the mentor's note, so it is at most
  one stop ahead, as today.
- **Never one adult with one student.** A team of one is offered session days only, and a talk starts
  with at least 2 students (`TALK_MIN_STUDENTS`). The preview cannot check who turns up.

- **Talks.** `MENTORS` lists who takes talks and on which evenings (Big and Angpao, Monday to Saturday).
  Each free mentor takes one team per evening, which is an assumption. No talks on Sundays or in `BREAKS`
  (28 Dec to 3 Jan, 30 Jan to 1 Feb).

## The foundation check

Teams build a good idea and still get no good feedback, often because the target group is too broad
(Big, 22 Dec). So the loop is built around finding the weak root.

- **Blocks** (`lib/content/shift-high/blocks.ts`) come from the stops, roots first: who, problem, today,
  promise, works, used, back. They replace the "still missing" list; there is no second system.
- **Level** is set by the team from its evidence: guess, heard from real people, seen people do it. A
  mentor confirms or questions it. No evidence, or a questioned block, counts as a guess.
- **Riskiest** (`riskiest`): the weakest block reached so far, and the deepest of equals. It never stops
  a team from building.
- **Poor reaction** (`poorReaction`, `traceBack`): walk down from the current stop to the roots and fix the
  weakest block. Work already sent stays.
- **Notes** name the block their one thing strengthens (`Note.block`), and carry the verdicts.
- Teams ก and ข show the case: a working product, a lukewarm reaction, a target group that is too broad.

## The mentor's page

Tested by giving fresh readers only the page (22 Dec). They explained the weak block well, and said the
page told them what to think and hid the team's work. So the page now goes from facts to suggestion:

1. What the team asks for, where it is, whether the last one thing was done, the next talk.
2. The product (a picture and a link), what people did or said in the team's words, and the board part
   the team sent, readable in place.
3. Who the team said it is for, in every answer, side by side with dates (`Send.forWho`, asked afresh with
   each send). Answers can each read fine and still be for different people. The page never says so.
4. What the team says about each block: where it knows it from (`level`), and apart from that how it went
   (`outcomeOf`). Strong evidence of a bad result must not read like success. Under it, one quiet line with the block
   `weakPoint` picks. It reads only the levels, so it can be wrong, and says so.
5. After the talk, the note. The mentor picks the riskiest block; nothing is chosen for them, and the one thing starts empty with the
   block's small test beside it, because the team chooses. The pick then
   goes before the page's own suggestion, for the team too, until the team sends again.

"It works" (stop 4 and its block) means people finish the main task **and** what they get is right.

Team จ tests a wrong suggestion: a fresh reader (22 Dec) rejected it from the evidence. Team ฉ shows answers
that are for different people.

Content: `lib/content/shift-high/stops.ts` (stops) and `stop-guide.ts` (lesson, activity, frame, mentor
guide). Stop 7 has no fitting lesson yet. Stop 6 reuses the stop 1 lesson. The stop 5 lesson covers
fixing with AI, not watching people.

## What is reused

- **#802:** the 7 stops and their words. **#801:** the flight, the route line and the page styles.
- **#800:** the ถาม AI prompt, rewritten for stops. The helper sheets are #802's canvases (`StopCanvas`).
- **The live board's lasso rule** (`lassoPick`).

Elemental, as patterns for the real version (no Elemental code runs in this preview):

- Booking: `mentor_bookings`, `mentor_availability`, `mentor_profiles`, the booking locks in
  `elemental__mentor_book`, and cancel in `lib/supabase/elemental-mentor-door.ts`. The booking
  already belongs to the team, not to a student.
- Not reusable as it is: `elemental__mentor_days` is fixed to 6 to 9 December, slots are 30 minutes,
  and a booking waits for the mentor to accept.
- Team notes: the notes table, the read marker behind the unread dot, and the Discord post.
  Not copied: staff-only memos, scores, and hiding who wrote a note.

## The real version

Build order. Each database step needs Big's go.

1. **Stops in the database**: see `shift-high-seven-stops.md` (new `stop` columns, never reusing `station`).
2. **Submissions**: the circled elements are already saved (`elements`), so the brief can draw them. Add `for_who`, `happened`, `changed_mind`, `help_wanted`, `answer` (to the last note's question), `last_thing` and `last_thing_done`
   (yes, partly, no) to `shift_high_submissions`. Rework `shift_high_submit` to move the team on.
3. **Notes**: new table `shift_high_team_notes` (team, stop, submission, mentor, four lines with length
   checks, two "seen" flags, created_at), plus `shift_high_team_note_reads` for the unread dot. RLS on,
   service role only. `shift_high_teams` gets `focus` and `focus_by`.
   Teams also need a product link and a picture (`product_url`, `product_image`): a link opens a site
   students made, so check the address and open it in a new tab.
4. **Blocks**: new table `shift_high_team_blocks` (team, block, level, evidence, board element, verdict,
   mentor, dates), one row per team and block, plus `block` on submissions and notes, and `reaction` on
   submissions. RLS on, service role only.
5. **Talks**: `mentor_bookings.shift_high_team_id`, and a list of SHIFT High mentors with their evenings.
   New functions for open slots and booking: 19:00 only, session days, a lock per mentor and per team,
   at least 2 members. Decide whether a booking is confirmed at once (the preview assumes yes).
6. **Pages**: put the loop's components on `/shift-high/team`, the board's ส่งคำตอบ and
   `/shift-high/mentor/teams`, reading real data. Remove the 12-station review form after the switch.
7. **Discord** (bot, released separately): post the booking, a reminder and the new note in the team's
   own room. The bot needs each team's room id, which no SHIFT High table holds today.
8. **Safeguarding checks**: mentors only see the queue; first names only; a mentor's note is visible to
   the whole team; what to do when only one student turns up.
9. **Clean-up**: delete the sample pages, `loopSample.ts` and the 7-stop preview.
