# Elemental: voice-room time log

The Elemental bot logs who sits in which Discord voice room, when they come
and go, and how their mic, headphones, camera and screen share are set
(HAC-117, December 2026). It is for an internal study of how working together
relates to final scores. Never published.

**Never audio.** The bot never joins a voice channel and never receives
audio. It reads Discord's voice *state*, the same "who is in this room, muted
or not" every member sees in the channel list, from the `VoiceStateUpdate`
gateway event it already gets. `bot/src/elemental/__tests__/voicelog.test.ts`
fails if any file in `bot/src/elemental` imports `@discordjs/voice`.

**Team voice rooms only.** A stay is stored only in a channel that is some
team's `elemental_teams.discord_voice_channel_id`. Shared rooms, staff lounges
and safety rooms are never written; moving into one closes the team-room stay
as `moved`.

**Only people who said ok.** The bot logs a person only while their current
choice on the notice is "ตกลง" (see [Consent](#consent)). No answer and
"ไม่ตกลง" both mean nothing is written, enforced in SQL.

**Off by default.** The bot logs only with `ELEMENTAL_VOICE_LOG=1` in its
env, and posts the notice only with `ELEMENTAL_VOICE_NOTICE_POST=<edition>`.

## Consent

Migration `20261208000000_elemental_voice_consent.sql`, bot
`bot/src/elemental/features/voiceconsent.ts`, copy
`lib/elemental/voice/notice.ts` (shared by the page and the bot).

- The page: `/hackathon/elemental/terms#voice-log`, Thai first, English below,
  each with a part for parents. No parent mailing (Big, 2026-12-07): students
  may forward the link.
- The post: with `ELEMENTAL_VOICE_NOTICE_POST=elemental-2026` the bot posts the
  notice once in the news channel of the server whose `elemental_settings.edition`
  is that key (`channel_ids.news`), with a link button and "ตกลง" / "ไม่ตกลง".
  `elemental_voice_notice_posts` claims the post before sending and records the
  channel, message id and time after, so restarts and redeploys never post it
  twice. No news channel, or one the bot can't write to: nothing is posted and
  the log says why in one line. The bot logs the channel's name when it posts.
- A click: `elemental_bot_voice_consent_set` keeps one current choice per person
  per edition in `elemental_voice_consents` (with the notice version and a
  `history` of every change) and answers only that person (ephemeral). Anyone may
  answer, staff and mentors too. The buttons carry no state (`el|vcok`,
  `el|vcno`), so they work after any restart.
- "ไม่ตกลง", now or later: deletes every stay and span of theirs in the edition.
- Lock order everywhere: the edition row, then the person's choice row, then
  their stays.
- Staff page: counts of ok, not ok, and linked Discord accounts with no answer.

### The notice by DM

Migration `20261208010000_elemental_voice_notice_dm.sql`, bot
`bot/src/elemental/features/voicedm.ts` (Big, 2026-12-07: "when they join
voice just let bot dm them"). Off unless `ELEMENTAL_VOICE_NOTICE_DM=elemental-2026`.

- Who: someone in a team voice room (a join or move, or the 5-minute scan of who
  is in voice) with no current choice. Shared rooms and staff lounges never
  trigger it, the same rule as the log. Someone who answered in #news is never
  DMed.
- Once per person per edition, ever: `elemental_bot_voice_notice_dm_claim`
  claims in `elemental_voice_notice_asks` before the send, so restarts,
  redeploys and two joins in a row never send a second DM.
- The DM: one opening line (`VOICE_NOTICE.discord.dmIntro`), the same Thai
  notice, the link button and ตกลง / ไม่ตกลง. Their ids carry the server
  (`el|vcok|<guild>`) because a DM has none; a press saves the choice through
  the same `elemental_bot_voice_consent_set` as #news.
- Pace: one queue, one DM a second. A rate limit or anti-spam answer releases
  that claim (they are asked on a later join) and pauses the queue for an hour.
- DMs closed (Discord code 50007): recorded as `closed`, never retried. No
  fallback post in team channels; the log keeps a count.
- **Stored about someone who has not agreed:** only that they were asked, when,
  and whether the DM was delivered (`sent`, `closed`, `failed`). Never which room
  or for how long: the room is checked, not kept. `elemental_voice_forget` and
  the edition purge delete these rows too.
- Logs: counts and codes only.

### Switching it on

1. Merge, `supabase db push`, deploy the bot (coordinator).
2. Set `ELEMENTAL_VOICE_NOTICE_POST=elemental-2026` in the bot's env and
   redeploy: the notice is posted once in news. Check the bot log line.
3. Optional, after 2: `ELEMENTAL_VOICE_NOTICE_DM=elemental-2026` DMs the notice
   once to people in team voice rooms who have not answered.
4. `ELEMENTAL_VOICE_LOG=1` (on since 2026-12-07). Only people who pressed "ตกลง" are
   logged, so the order of 2 and 3 doesn't risk logging anyone without consent.
5. After the hackathon, unset `ELEMENTAL_VOICE_LOG` and `ELEMENTAL_VOICE_NOTICE_DM`.
6. **By 11 Jan 2027 (Linear HAC-122): not automatic.** A staff member exports
   what the study needs (per-team totals carry no names), then runs, with the
   service role (Supabase SQL editor):
   `SELECT public.elemental_voice_forget('elemental-2026', 'forget voice elemental-2026');`
   It deletes every stay, span, choice and DM ask of the edition; with the choices gone
   the bot logs nobody even if the flag is still set. The edition-wide
   `elemental_purge_edition` deletes them too, later.

## Tables (migration `20261207220000_elemental_voice_sessions.sql`)

| Table | One row is | Keys |
|---|---|---|
| `elemental_voice_sessions` | One stay in one voice channel | `discord_user_id`; `member_id`, `member_team_id`, `registration_id` (who, as the island knew them at join); `channel_id`, `room_team_id` (the team whose room it is, NULL for shared rooms); `joined_at`, `left_at`, `last_seen_at`; `opened_by` (`join`/`resync`); `close_reason` (`left`/`moved`/`bot_stop`/`resync`) |
| `elemental_voice_spans` | Part of a stay with one mute/deafen/camera/screen state | `session_id`, `started_at`, `ended_at`, `self_mute`, `self_deaf`, `server_mute`, `server_deaf`, `camera`, `streaming` |

At most one open stay per person per server (partial unique index). RLS on
both tables; only the service role and admins (inert policy) read them.

## Writes (all through `elemental_bot_*`, the bot's least-privilege login)

- `elemental_bot_voice_event(guild, user, channel|null, at, state)`: one
  change. Opens, moves, closes or splits a span. An event older than the
  stay's `last_seen_at` returns `stale` and changes nothing. A student who
  links Discord while already in the room gets their member, team and sign-up
  filled in on the next event or resync.
- `elemental_bot_voice_resync(guild, present, at)`: 20 s after start, 5 s
  after every shard ready or resume, then every 5 minutes, the bot sends who is in voice now. A stay nobody is in any
  more closes at its `last_seen_at` (the bot missed the leave, e.g. it was
  down); everyone present is opened (`opened_by = 'resync'`) or refreshed.
- `elemental_bot_voice_close_all(guild, at)`: a clean shutdown closes every
  open stay. A crash leaves stays open until the next resync, which closes
  them at their last sighting, so time is never counted past what was seen.
- Blind stretches (`20261207230000_elemental_voice_log_hardening.sql`): a stay
  not seen for over 10 minutes (two resyncs) ends at its last sighting when the
  next event, resync or shutdown arrives, and a fresh stay opens if they are
  still there. A stop while the bot is disconnected closes nothing; the next
  start's resync does it.

Writes are ordered per server (one queue key per guild) and never throw into
the gateway handler. Logs carry function names and counts, never ids.

## Reads

`elemental_voice_team_totals(edition)` (service role only): per team,
students only, in their own team's room: `students_seen`, `room_minutes`,
`unmuted_minutes` (not self/server muted or deafened), `camera_minutes`,
`screen_minutes`, `together_minutes` (two or more of the team in the room at
once), `last_seen_at`. Room, unmuted, camera and screen minutes are
student-minutes (two students for an hour = 120); together is clock time. An
open stay counts up to now while the bot saw it in the last 10 minutes, else
only to its last sighting.

Staff page: `/admin/hackathon/elemental/voice` (admin only), sorted by time
together.

## Retention

When `elemental_purge_edition` stamps `elemental_editions.purged_at`, a
trigger (`elemental_editions_voice_purge`) deletes every stay and span of that
edition. Export what the study needs before the purge date. After the purge
the edition takes no new voice rows (a late resync returns `purged`).

## Testing

- `pnpm test bot/src/elemental/__tests__/voicelog.test.ts bot/src/elemental/__tests__/voiceconsent.test.ts bot/src/elemental/__tests__/core.test.ts`
- SQL, on a throwaway local Postgres (no credentials, never prod):
  `ELEMENTAL_PG_BACKEND=local pnpm test:db:elemental voice`. It applies
  every Elemental migration twice, then runs
  `supabase/tests/elemental/core/voice_log.test.sql` (minute totals, resync,
  grants, RLS), `voice_log_hardening.test.sql` (purged editions, blind
  stretches, shutdown after a disconnect) `voice_consent.test.sql` (no row
  without an ok, ok then not ok deletes, history, post once, forget) and
  `voice_notice_dm.test.sql` (no DM to someone who answered, once only, closed
  not retried, nothing about the room stored, forget and purge).
- Bot: `bot/src/elemental/__tests__/voiceconsent.test.ts` (buttons survive a
  restart, a click saves only that person's choice, the post goes out once).

## Not done here

- The bot is not deployed and the migration is not applied: both wait for Big.
