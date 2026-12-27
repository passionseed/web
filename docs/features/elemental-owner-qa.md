# Elemental owner Q&A: sessions, feed and Discord posts

Problem owners with the mentor role each pick one group Q&A (30 or 60
minutes, 6 to 9 Dec 2026) on the web. Staff host it on Google Meet and admit
people from the waiting room. Nobody books. This page is for the next agent
who touches the Q&A posts in Discord.

## Where things live

| Part | File |
|---|---|
| Shared timing and feed parsing (web and bot) | `lib/elemental/core/qa.ts` |
| Sessions, staff Meet links (bucket, no database) | `lib/hackathon/elemental/owner-qa-store.ts` |
| Which speakers have a poster sheet | `lib/hackathon/elemental/qa-posters.ts` |
| Bot feed route (shared secret) | `app/api/hackathon/elemental/owner-qa/feed/route.ts` |
| Bot poller and posts | `bot/src/elemental/features/ownerqa.ts`, copy in `bot/src/elemental/copy/ownerqa.ts` |
| Student page | `app/hackathon/elemental/qa/page.tsx` |
| Posters (PR #622) | `app/hackathon/poster/elemental/qa/page.tsx`, sheets in `public/hackathon/poster/elemental/qa/sheets/qa-<org>.webp` |

## What the bot posts

The bot polls the feed every minute (`ELEMENTAL_QA_URL` and
`ELEMENTAL_QA_SECRET`; unset: no Q&A posts at all). It posts only in the
event server, never the rehearsal server, in every live team channel of the
session's element (a session with no element goes to news). No mentions, no
DMs.

| Claim kind | When | What |
|---|---|---|
| `qa_day` | 09:00 Bangkok on a session day, until that day's last session starts | The element's sessions that day, and when the link will come |
| `qa_soon` | 10 min before the start, up to 15 min after it. Only where `ELEMENTAL_QA_STUDENT_REMINDER` is off | Speaker, time, Meet link, how to join |
| `qa_soon` (5-minute reminder) | 5 min before the start, up to 10 min after it, never after the end. Only where `ELEMENTAL_QA_STUDENT_REMINDER` is on | Speaker, time, Meet link, how to join, and the speaker's poster attached |

Each message is claimed per channel in `elemental_posts`
(`elemental_bot_post_claim`, key `<org>|<start ISO>|<team id>`) before it
is sent, so restarts and two bots never post twice. A failed send is marked
failed and claimed again the next minute. No Meet link yet: the link post
waits (logged once) and goes once staff add one inside the window. The feed's
`meetUrl` already falls back to the one shared default Meet room.

## The student reminder flag (HAC-120)

`ELEMENTAL_QA_STUDENT_REMINDER` on the bot, read like
`ELEMENTAL_INTERVIEW_BUTTON`: `on` (every server), edition keys from
`ELEMENTAL_GUILD_IDS` (for example `elemental-2026`), or unset/empty/`off`
(nowhere). Unset is exactly the behaviour before HAC-120; a test pins the
10-minute text byte for byte.

When on in a server, the 5-minute reminder (claimed under `qa_soon`, the same claim as the 10-minute post, so the two can never both go) replaces the 10-minute
`qa_soon` post, so a session never gets two link posts, and the 09:00 list
says 5 minutes. If the flag is switched on between a session's 10-minute and
5-minute marks, that one session gets both posts (the claims have different
kinds).

The poster: the feed adds `posterPath` (a path, not a URL) for orgs listed in
`qa-posters.ts`. The bot resolves it against the feed's own origin, fetches
it once per process after a claim succeeds (https only, image types only, at
most 8 MB, 10 s timeout, no redirects) and attaches it. Any failure posts the
reminder without the image (logged once). A new poster: export its sheet to
`public/.../sheets/qa-<org>.webp`, add the org to `QA_POSTER_ORGS`; the test
in `lib/hackathon/elemental/__tests__/qa-posters.test.ts` checks the file
exists and that every poster session is listed. The poster org must be the
bucket org slug the feed uses, or no image is attached.

## Testing without posting to live channels

- `pnpm test --no-watchman bot/src/elemental/__tests__/ownerqa lib/elemental/__tests__/qa.test lib/hackathon/elemental/__tests__/qa-posters app/api/hackathon/elemental/owner-qa`:
  the poller runs end to end against a fake database, Discord and feed
  (`harness()` in the ownerqa test). Add cases there, not in a real server.
- Never point a local bot at the event server to try a post: it is the only
  server the Q&A posts go to. The rehearsal server never gets them by design,
  so a live dry run is not possible without changing that guard.
- To look at the feed itself: `curl -H "x-elemental-qa-secret: $ELEMENTAL_QA_SECRET" <web>/api/hackathon/elemental/owner-qa/feed`
  (read only; prints owners' credit names, no contacts).
