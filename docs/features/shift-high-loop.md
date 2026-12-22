# SHIFT High loop: work, send, talk, note (preview)

Linear PS-343. A clickable preview with made-up teams at `/shift-high/loop`, on pull request previews
and local dev only (404 on production and staging). **Nothing in "The real version" below has been
built or run.** All Thai is a draft for Big.

Goal: a mentor who has never met a team reads one page for 3 minutes and can say where the team is
and what it needs. A student opens the team page and knows what to do next within 10 seconds.

## The loop

| Step | Page | Rule |
|---|---|---|
| Team page | `/shift-high/loop` | One thing to do now, one main button (`nextStep`). The mentor's note sets the one thing; the team may replace it |
| Learn | `/shift-high/loop/stop/<n>` | One lesson, one activity, the board frame, ถาม AI |
| Send | `/shift-high/loop/send` | Was the last one thing done, circled work, what changed our mind, what help we want |
| Book | `/shift-high/loop/book` | Next free 19:00 first; on Mon, Wed and Sat the talk happens during the session |
| Queue | `/shift-high/loop/mentor` | Black hole first, then talks by time, then unanswered work |
| Brief | `/shift-high/loop/mentor/<team>` | What the team needs, where it is, its latest work, how to judge both checks, the last note |
| Note | on the brief | Four lines the whole team reads. There is no private note |

Rules live in `lib/shift-high/loop.ts`:

- **Moving on.** A team moves on when it sends. `APPROVAL_STOPS = [7]` lists the stops that wait for a
  mentor. Big has not decided this yet; listing all seven makes every stop wait.
- **The ship never goes back.** A check the mentor did not see stays on the team page as still missing.
- **One unread piece of work at a time.** A team sends again after the mentor's note, so it is at most
  one stop ahead, as today.
- **Never one adult with one student.** A team of one is offered session days only, and a talk starts
  with at least 2 students (`TALK_MIN_STUDENTS`). The preview cannot check who turns up.

Content: `lib/content/shift-high/stops.ts` (stops) and `stop-guide.ts` (lesson, activity, frame, mentor
guide). Stop 7 has no fitting lesson yet. Stop 6 reuses the stop 1 lesson. The stop 5 lesson covers
fixing with AI, not watching people.

## What is reused

- **#802:** the 7 stops and their words. **#801:** the flight, the route line and the page styles.
- **#800:** the frames for stops 1 to 3 and the ถาม AI prompt, rewritten for stops.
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
2. **Submissions**: add `changed_mind`, `help_wanted`, `last_thing` and `last_thing_done`
   (yes, partly, no) to `shift_high_submissions`. Rework `shift_high_submit` to move the team on.
3. **Notes**: new table `shift_high_team_notes` (team, stop, submission, mentor, four lines with length
   checks, two "seen" flags, created_at), plus `shift_high_team_note_reads` for the unread dot. RLS on,
   service role only. `shift_high_teams` gets `focus` and `focus_by`.
4. **Talks**: `mentor_bookings.shift_high_team_id`, and a list of SHIFT High mentors with their evenings.
   New functions for open slots and booking: 19:00 only, session days, a lock per mentor and per team,
   at least 2 members. Decide whether a booking is confirmed at once (the preview assumes yes).
5. **Pages**: put the loop's components on `/shift-high/team`, the board's ส่งคำตอบ and
   `/shift-high/mentor/teams`, reading real data. Remove the 12-station review form after the switch.
6. **Discord** (bot, released separately): post the booking, a reminder and the new note in the team's
   own room. The bot needs each team's room id, which no SHIFT High table holds today.
7. **Safeguarding checks**: mentors only see the queue; first names only; a mentor's note is visible to
   the whole team; what to do when only one student turns up.
8. **Clean-up**: delete the sample pages, `loopSample.ts` and the 7-stop preview.
