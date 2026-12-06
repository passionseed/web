# Elemental news digest (HAC-120)

The bot's `#news` posts in the Elemental server, and the switch that turns them
into one useful post a night. Off by default: until `ELEMENTAL_NEWS_DIGEST` is
set on the bot, news behaves exactly as before.

## Why

Measured on Mon 7 Dec 2026 (read-only, `elemental_posts` and the news
channel's message history):

| Day | Posts in news | What |
|---|---|---|
| Fri 4 Dec | 3 | opening, campfire call, nightly card |
| Sat 5 Dec | 6 | call, card, 4 bells (one per team with a first tester) |
| Sun 6 Dec | 3 | call, card, 1 bell |

12 posts, 0 reactions, 0 replies or threads. Only the bot posts there. 5 of
134 live teams had a first real tester logged, so most teams' real next step
is "talk to one real person and log it".

## What the switch changes

| Post | Off (today) | On |
|---|---|---|
| 19:55 campfire call | news | unchanged (it has its own next step: join the voice room now) |
| 20:30 nightly card | images + totals caption | same images; the caption becomes the **digest** |
| Bell (first tester per team) | one news post per team, any time | no post; the team is named in that night's digest |
| 09:00 owner Q&A list for a mentor with no element | news | unchanged (`ownerqa.ts`, not this switch) |
| 12:00 Demo Day post | news | unchanged |
| Opening (Fri 4 Dec only) | news | unchanged |

News goes from 3 to 6 posts a day to 2.

The digest (`bot/src/elemental/copy/news.ts`, all Thai lines `[TH-REVIEW]`):

1. One next step, right under the header so it shows on a phone first,
   picked from the numbers (`nextStepKind`): log a real tester with
   `/tester` while fewer than half the teams have one; else write the next
   board column (opened from the pinned **ไวท์บอร์ดของทีม** message) while
   fewer than half have a full board; the night before hand-in, check the
   board; after hand-in, judging and Demo Day. A hand-in countdown follows
   the tester and board steps.
2. Where teams stand: teams with a real tester (lit lanterns) of all live
   teams, then the teams whose first tester was logged since the last post
   (at most 10 named, the rest counted, written as the bell wrote them:
   `NN · element · project`), teams checked in today, teams with all 7 board
   columns, board columns per element.
3. The island link.

## How it never double-posts

- The digest is the card: same group claim (`sch_card`, key = day) and part
  claim (`sch_card_msg`), so switching the flag mid-week never sends a second
  card that night.
- Each team in the digest is claimed under the bell's own claim (kind `bell`,
  key = team id) right before the send, and marked with the send's outcome.
  A team the bell already rang is never named; a team the digest named never
  rings. A failed digest releases its teams and the retry names them once.
- A team claim has a 15-minute lease (`FIRST_LEASE_SECONDS`): if the bot dies
  between claiming a team and marking it, that team is named the next night
  instead of never. A claim that errors is marked failed, so it is retried.
- With the switch on, `bell.ts` returns before claiming anything.

## Turning it on (waits for Big's go)

`ELEMENTAL_NEWS_DIGEST` in the bot's `bot.env`, same values as
`ELEMENTAL_INTERVIEW_BUTTON`: `elemental-dryrun` (rehearsal server only),
`on` (every server), unset or `off` (today's posts). Restart the bot. Try it
in the rehearsal server first: `/el post-now kind:card` there sends the
digest at once.

## Testing without posting to live channels

- `pnpm test --no-watchman bot/src/elemental/__tests__/news.test.ts bot/src/elemental/__tests__/schedule.test.ts bot/src/elemental/__tests__/bell.test.ts`
  (fake database and fake Discord; nothing leaves the machine).
- Print a digest from made-up numbers: import `NEWS` from
  `bot/src/elemental/copy/news.ts` in a scratch `npx tsx` script and call
  `NEWS.digest(stats, firsts)`.
- Measure again (read-only): `supabase db query --linked "select (claimed_at at time zone 'Asia/Bangkok')::date, kind, count(*) from public.elemental_posts where edition = 'elemental-2026' group by 1, 2 order by 1, 2"`.
