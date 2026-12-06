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

**Off by default.** The bot logs only with `ELEMENTAL_VOICE_LOG=1` in its
env, so logging starts after students have been told (notice draft in
[`elemental-data.md`](elemental-data.md)).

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

- `pnpm test bot/src/elemental/__tests__/voicelog.test.ts bot/src/elemental/__tests__/core.test.ts`
- SQL, on a throwaway local Postgres (no credentials, never prod):
  `ELEMENTAL_PG_BACKEND=local pnpm test:db:elemental voice_log`. It applies
  every Elemental migration twice, then runs
  `supabase/tests/elemental/core/voice_log.test.sql` (minute totals, resync,
  grants, RLS) and `voice_log_hardening.test.sql` (purged editions, blind
  stretches, shutdown after a disconnect).

## Not done here

- The bot is not deployed and the migration is not applied: both wait for Big.
