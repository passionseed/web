# SHIFT High: 7 stops built around one real place (proposal)

Linear PS-343. Big, 26 Dec 2026: teams find a partner first, build with it, then try it for real.
**Not approved. This branch exists so Big can compare it with the 7 stops on #806.** Previews and local
dev only. Nothing here changes the live 12-station map, the database or any student. All Thai is a draft.

## The idea

Today a team can reach stop 5 on friendly opinions. Here the same 7 slots run through one real place that
agrees to a bit more each time:

| Stop | What the team earns | What the place gives |
|---|---|---|
| 1 | Three talks, and one place sent to staff to check | 10 minutes |
| 2 | Seeing the real work once, one number counted by the team | 20 minutes, on a day they pick |
| 3 | A partner: marks on the sketch, and the day they named themselves | One real task and a date. They keep something useful, such as a blank form |
| 4 | It works on three made-up samples that they say look real | A look at the samples. A school may give a blank form, never real records |
| 5 | One day of real use, with the go, fix or stop line written first | One day they pick, with the old way running alongside. Five days only after a good first day |
| 6 | The same number again, and the partner's own decision | A clear answer |
| 7 | The story, and an ask that leads to the next place | A yes or no on its name |

- The seven blocks (`blocks.ts`) still map to the same stops.
- Students and partners read "ลอง 1 วัน" or "ลองใช้ 5 วัน", never "pilot".
- **A step is never made by sending work, and neither is a move.** At stops 1 to 6 the ship waits until the team
  has written when the main thing happened (`LoopTeam.proofs`, `NEEDS_DAY`, `dayAskAt`). It can send work before
  that to get help, send again to say the day, and read the next stop early, marked as looking ahead. Stop 7
  waits for a mentor. **A question for Big:** before 26 Dec a team moved on the moment it sent. An empty
  `NEEDS_DAY` brings that back.
- **They named the day, or it is not agreed.** No answer means no, and nobody chases.
- **Three ways to watch real work, all counted the same** (`VISIT_WAYS`): with a teammate, with a parent or teacher
  while teammates listen by phone, or on a group video call with our adult in it.
- At a school, a teacher who knows the team makes the introduction.
- `PARTNER_STEPS` and `PartnerTrail` show how close a team is, on the map and on the team page.
- A team without a partner goes on. It sees what it does instead, never a row of empty steps.

## Safety

`lib/content/shift-high/safety.ts` holds the rules in three short groups, with the three that matter most first.
**Every visit waits until `CHECKER` has checked the place.** Big has not named that adult, so it reads
"ทีมงาน PassionSeed (รอใส่ชื่อ)" and points to #คุยกัน-รอบ1. Until there is a name, no team should start visits. The
lock is only shown here: the real version must also refuse it on the server.

This differs from the written proposal in one place. Its stop 1 ended with a booked visit. With visits locked,
stop 1 ends when the team sends one place to be checked, and the date comes after that.

## What the page may say about people (26 Dec, fourth round)

- Sent, someone tried it, and a mentor has looked are three records, written in words. The map ticks a stop only
  when a mentor has confirmed its day, or has looked where there is no day.
- A day is the team's word ("ทีมบอกว่า") until a mentor ticks it in the note (`LoopTeam.confirmed`,
  "พี่ยืนยันแล้วว่า"). The ship moves either way. The page never tries to catch a lie, it only says who says so.
- What a team sent shows first. How it knows is a separate line, and saying nothing is not called a guess.
- "Could not finish it" and "did it, but would not use it again" are two answers. They lead to different next steps.
- A try is described in the team's own words. A stop with nothing to try never shows a result.

## Made-up teams

| Team | Shows | Map | Loop |
|---|---|---|---|
| Only an idea | Station 1, nothing sent, two teammates, one thing to do in 10 minutes, seen on Monday 4 January | `?team=idea` | มีแค่ไอเดีย |
| School library | About to win its partner; later at stop 5 | `/shift-high/map/seven` | มีพาร์ตเนอร์ |
| Exam plan | No partner, and doing fine | `?team=solo` | ยังไม่มี |
| Lost and found | Its place is not checked yet | `?team=wait` | รอตรวจที่ |

## Little to read (Big, 26 December)

Big on the page before this: "Not a good thing for students to read. They're not gonna read that." So:

- The team's page is one picture, one line (`go`) and one button. A test keeps it under 170 letters.
- A stop is three short steps (`steps`), one button and the safety rules at a glance. All else is folded.
- Sending asks one question a screen, then shows what the mentor will read. Any line there can be changed.
- The mentor's one thing is at most 60 letters, because it becomes the team's headline.
- Everything that used to be on the team's page is on `/shift-high/loop/story`.

Nothing was deleted from the rules: the full checks and safety rules are one tap away.

## Who to start with (Big, 26 December)

Big asked whether a team should find a partner first, because a partner is easier to talk to and can reach more
customers, then decided: "They can pick. And it leads to customer still." So stop 1 opens with two buttons:

- **The people who have the problem.** Three steps, as before.
- **Someone who can introduce them**, such as a teacher or a shop owner. Draw who is involved, talk to the one who
  meets them most, ask for three introductions.

Both ways pass on the same thing: three people who have the problem told the team about the last time. What the
introducer thinks does not count as one of them. The safety rule is the same too: only people the family or the
school knows, even when someone else introduces them. The mentor sees which way the team picked.

Still a guess: that a partner is easier for a student to talk to. One week after the first class, count how many
teams on each way have talked to three people.

## The mentor side (Big, 26 December: "Also build the mentor side")

The same rule as for students: one thing at a time, the rest folded.

- **Queue** (`/loop/mentor`): who waits and why, one line each, then the places waiting for a check.
- **Brief** (`/loop/mentor/[team]`): what the team wants, what happened in its own words and pieces, two questions to
  ask, one button. Each folded row shows its latest fact. The rule for a single student is always in view.
- **Note** (`/loop/mentor/[team]/note`): one question a screen, then what the whole team will read, each line open to
  change. Nothing is picked for the mentor. Lines to start from are offered under "not seen yet" and "one question"
  only: what the mentor saw is always the mentor's own words, and the one thing is the team's.
- **Place check** (`/loop/mentor/[team]/place`): three lines, and the visit opens only when all are ticked. The lines
  come from the rules in `safety.ts`; which adult does this, and whether three is enough, is Big's call. The real
  version must check on the server who is asking, and keep who said yes and when. There is no way yet to say no to a
  place and tell the team why.

The team's send and the mentor's note share one form (`askFlow.ts`, `Ask.tsx`).

### Mentors and their pings (Big, 26 December: "any way to get notification", "at least one mentor per team")

- Every team has at least one mentor (`LoopTeam.mentors`). A team without one asks for one on its brief, and whoever
  writes it a note becomes its mentor. The last mentor cannot leave until another has joined.
- The queue shows my teams, teams with no mentor, and teams nobody has answered for a day. Other mentors' teams are
  folded.
- Pings go to one private mentors' room on Discord, where mentors already run the class (`lib/shift-high/pings.ts`):

| When | Who is mentioned |
|---|---|
| A team is stuck, or sends work | Its own mentors. Every mentor when it has none |
| 24 hours with no answer and no talk booked | Every mentor |
| A place waits for its check | The adult who checks places, still unnamed |

- Nothing goes out from 22:00 to 08:00 or in the class breaks. It waits for 08:00 on the next working day. The hours
  are a guess. So a team stuck during a break hears nothing until the class is back.
- A ping has the team's name and stop, never a student's name, words or place.
- `/loop/mentor/pings` shows the messages. **Nothing is sent.** The real version needs: the teams, their mentors and
  sends in the database, each mentor's linked Discord account, a private room students cannot see, one record per ping
  so none goes twice, and mentions limited to the mentors named (a team's name must never be able to ping anyone).
- The mentor side can be added to a phone's home screen as its own app. It sends no notifications itself: on an iPhone
  that works only after each person adds it and allows it, so Discord does that job.
- Booking does not know a team's own mentor yet: it still offers whoever is free.

## If Big picks this

Move the content into #806, then add to the real version: the place, who checked it and when, and the lane
(5 days, 1 day, no partner yet). `docs/features/shift-high-loop.md` lists the rest.
