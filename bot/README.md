# PassionSeed Discord bot

One long-running process with up to four modules, chosen by `BOT_MODULES`:

- **`shift-voice`** (default): records SHIFT students' voice participation in
  the SHIFT server (time in voice, mic open, screen share, camera, joins) and
  feeds `/admin/shift/voice`.
- **`shift-quests`**: SHIFT High quests in the SHIFT server: quests, a private
  progress journal, group help, human review, Passioncoin and redemption.
  Slash commands only; it records nothing passively. See
  [`docs/features/shift-high-quests.md`](../docs/features/shift-high-quests.md).
- **`projectseed`**: records who was in voice, reminds people about the hours
  they declared, and answers `/stats`. Linear: PS-213.
- **`elemental`**: the Elemental hackathon (December 2026), inside the same
  process and with the same token as the SHIFT modules
  (`BOT_MODULES=shift-voice,shift-quests,elemental`), serving only its own
  servers. A bad `ELEMENTAL_*` value turns only it off. `BOT_MODULES=elemental`
  alone still works for a rehearsal. See "Elemental hackathon" below.

It is a gateway client, not a webhook or a serverless function. Discord sends
voice state only over the gateway, a WebSocket the bot keeps open, so it needs
a process that stays up (Railway, Fly, or any small VM). Vercel cannot host it.
shift-voice connects as `shift_voice_bot`, a database login that can call four
functions and read no table (`supabase/migrations/20261109200000_shift_voice_bot_role.sql`),
so the host never holds the service role key. projectseed still uses
`service_role`-only functions (`supabase/migrations/20260801000000_projectseed_bot_rpcs.sql`).

## Running

```bash
pnpm bot:dev        # local, reads .env.local
pnpm bot:start      # production
pnpm bot:register   # projectseed, shift-quests and elemental: once, and after changing any slash command
pnpm bot:smoke      # loads every module and draws a tiny island: no Discord, no database
```

Run one instance at a time. Two would both write rows for the same people.

**Registering never starts a bot.** `--register-commands` makes its REST calls
to Discord and exits without logging in to the gateway, so it is safe while the
deployed bot runs. (A second gateway client would close and reopen every open
voice row of the running one.) On the host it uses the container's own
environment:

```bash
ssh <ssh-host> docker exec passionseed-discord-bot node --import tsx bot/src/index.ts --register-commands
```

**projectseed must never register in the SHIFT server.** Its registration
(`registerCommands` in `bot/src/commands.ts`) replaces every command the bot's
Discord application has in `DISCORD_GUILD_ID` with its own list (`/stats`).
With one token for both, as one process requires, a `DISCORD_GUILD_ID` equal
to `DISCORD_SHIFT_GUILD_ID` would delete every SHIFT High command. Keep the two
IDs different, and check them before registering with `projectseed` in
`BOT_MODULES`. The shift-quests registration only touches its own commands.

## Deploying

Any host with Docker works. `bot/deploy.sh` ships the committed bot (not the
whole web app), builds `bot/Dockerfile` on the host, checks the new image,
swaps the `passionseed-discord-bot` container (`--restart unless-stopped`, so it
comes back after a crash or reboot) and installs `bot/watchdog.py` in the
host's crontab.

On the host, in `~/passionseed/discord-bot/` (`chmod 600`, never in the repo):

- `bot.env`: plain `KEY=value` lines without quotes, for the modules you run
  (see Environment).
- `alert-webhook`: a post-only Discord webhook URL for a staff channel. The
  watchdog posts once when the container has been stopped or unhealthy for 10
  minutes, and once when it is back.

```bash
bot/deploy.sh <ssh-host>                              # deploy HEAD
bot/deploy.sh <ssh-host> --rollback                   # run the previous image again
ssh <ssh-host> docker logs -f passionseed-discord-bot  # logs
ssh <ssh-host> docker stop passionseed-discord-bot     # stop
```

A deploy stops at the first step that fails:

1. **Stage.** Only `bot/`, the two lib files it imports and `tsconfig.json`,
   from HEAD (uncommitted bot changes refuse), plus a `package.json` pinned to
   the versions in `node_modules` here. The pinned packages are `DEPS` at the
   top of `bot/deploy.sh`, the one list; a package missing from `node_modules`
   refuses.
2. **Build** on the host, tagged with the revision only.
3. **Smoke check.** The new image runs once with `--network none` and
   `bot.env`: `bot/src/smoke.ts --env` loads every module, validates the
   environment the way startup does and draws a tiny island. On failure the
   deploy prints the revision, "The old container (<rev>) is still running;
   nothing changed", the last lines and the fix, and removes the new image.
   `pnpm bot:smoke` runs the same check here, without the env file.
4. **Swap.** The old container stops (30 seconds to close open voice rows, so
   two bots never overlap), the new one starts, and the deploy waits up to 4
   minutes for Docker to report it healthy. If it turns unhealthy, restarts or
   is still not healthy, the deploy prints its last log lines, stops it and
   starts the old image again. With `projectseed` alone no module writes the
   health file, so it waits for a minute without a restart instead.
5. **Keep.** The healthy image is tagged `latest` and the one it replaced
   `previous`; older images are removed.

**Rollback.** `bot/deploy.sh <ssh-host> --rollback` stops the running container,
starts the `previous` image and swaps the `latest` and `previous` tags, so
running it again returns to the image you rolled back from. Database migrations
are additive, so an older bot runs against a newer schema.

**Release order** when a release has migrations: `supabase db push`, then
`bot/deploy.sh`, then the register step. The migration rules are in
[`docs/features/shift-high-quests.md`](../docs/features/shift-high-quests.md);
the SHIFT High island rollout, step by step, in
[`docs/runbooks/shift-high-island-rollout.md`](../docs/runbooks/shift-high-island-rollout.md).
A bot newer than its database does not start: with `shift-quests` enabled,
startup reads `shift_quest_schema_version()` before any module runs, and when
it is below `REQUIRED_SCHEMA` (`bot/src/quests/index.ts`, now 2) the bot exits
with a message naming the migration to apply, so the swap fails and the old
container comes back.

**Health.** The container is healthy while heartbeats reach the database
(Docker `HEALTHCHECK`). After 15 minutes without one the bot exits and Docker
starts it fresh.

**The database login.** The migration creates `shift_voice_bot` without a
password. To set or rotate one, generate a random password, run
`ALTER ROLE shift_voice_bot WITH LOGIN PASSWORD '<SCRAM-SHA-256 verifier>'`
with `supabase db query --linked` (a verifier, so the plain password never
reaches Postgres logs), and put
`postgresql://shift_voice_bot.<project ref>:<password>@<pooler host>:5432/postgres`
in `bot.env` as `SHIFT_VOICE_DATABASE_URL`. TLS is verified against
`bot/supabase-ca.pem`, Supabase's root CA: the pooler's certificate does not
chain to a public one.

The SHIFT High logins (`shift_quest_bot` for this bot, `shift_quest_web` for
the website) are also created without LOGIN. Give them LOGIN and a password
with `pnpm shift:role-passwords` (`scripts/shift-quests-set-role-passwords.ts`)
from your own machine: it reads an admin URL and the new passwords from the
shell (`SHIFT_QUEST_ADMIN_DATABASE_URL`, `SHIFT_QUEST_BOT_PASSWORD`,
`SHIFT_QUEST_WEB_PASSWORD`), sends Postgres a SCRAM-SHA-256 verifier, prints
nothing secret and logs in as each role to prove it; `--check` changes
nothing and reports whether each role can log in, `--only bot` rotates one.
The full production order (migrations, checks, passwords, Vercel and bot
env, Discord setup, smoke test, rollback) is
[`docs/runbooks/shift-high-island-rollout.md`](../docs/runbooks/shift-high-island-rollout.md).

## Environment

| Variable | Module | Notes |
|---|---|---|
| `BOT_MODULES` | all | Comma-separated: `shift-voice`, `shift-quests`, `projectseed`. Default `shift-voice` |
| `DISCORD_SHIFT_BOT_TOKEN` | shift-voice | Falls back to `DISCORD_BOT_TOKEN`, like the web app, so the bot that hands out SHIFT roles is the one watching voice |
| `DISCORD_SHIFT_GUILD_ID` | shift-voice | The SHIFT server |
| `SHIFT_VOICE_DATABASE_URL` | shift-voice | The `shift_voice_bot` login through the pooler (see Deploying) |
| `DISCORD_SHIFT_GUILD_ID` | shift-quests | The SHIFT server (same variable as shift-voice) |
| `SHIFT_QUEST_DATABASE_URL` | shift-quests | The `shift_quest_bot` login through the session pooler: `postgresql://shift_quest_bot.<project ref>:<password>@<pooler host>:5432/postgres`, no `?sslmode=` (migration `20261111090600`; password with `pnpm shift:role-passwords`, see Deploying) |
| `SHIFT_ISLAND_URL` | shift-quests | Optional. Full URL of the island page, used as is, e.g. `https://www.passionseed.org/shift/island`. Falls back to `NEXT_PUBLIC_SITE_URL` + `/shift/island`. With neither set, the "🌐 เปิดเกาะบนเว็บ" button is left off. https only; http just for `localhost` and `127.0.0.1`, and only with `SHIFT_ISLAND_URL_ALLOW_HTTP=1` (Discord may refuse an http link button and fail the whole card, so to try the link locally prefer an https tunnel URL); a value that is set but refused also leaves the button off |
| `SHIFT_ROUND_CHIME` | shift-quests | Optional. `off` mutes the campfire chime. Otherwise, as each focus and rest round starts with someone at the fire, the bot joins the coworking voice channel for a few seconds, plays `bot/assets/sounds/{focus,rest}.ogg` and leaves. Needs Connect and Speak there |
| `SHIFT_REST_MUSIC` | shift-quests | Optional. `off` mutes only the rest music (it fades in a minute before each rest and plays through it); the chimes stay |
| `SHIFT_ENCOUNTERS` | shift-quests | Optional. `off` switches P'Seed's encounter off (no grant, no post); the island still shows chests already earned. Otherwise, every 2 minutes the bot asks `shift_quest_encounter_grant()` and posts each new encounter in the text chat of the student's voice channel (then the campfire room's chat, then the news channel), mentioning only those students. Needs View Channel, Send Messages and Attach Files in the voice channels' chat |
| `SHIFT_BOT_IDENTITY` | shift-quests | Optional. `off` leaves the bot's server profile alone. Otherwise, once per start, when its nickname in the SHIFT server is not "P'Seed" or it has no server avatar there, the bot sets both (`PATCH /guilds/{guild}/members/@me`; `bot/src/quests/identity.ts`, avatar drawn from P'Seed's grids). Only that server; the global profile, other servers and DMs are never changed. Needs Change Nickname |
| `SHIFT_ISLAND_URL_ALLOW_HTTP` | shift-quests | Optional. `1` lets the island link use `http://localhost` or `http://127.0.0.1` for local tries. Never set it in production |
| `NEXT_PUBLIC_SITE_URL` | shift-quests | Optional. The site's address, e.g. `https://www.passionseed.org`; only read when `SHIFT_ISLAND_URL` is unset |
| `NEXT_PUBLIC_SUPABASE_URL` | projectseed | |
| `SUPABASE_SERVICE_ROLE_KEY` | projectseed | |
| `DISCORD_BOT_TOKEN` | projectseed | Regenerate in the Discord developer portal if it 401s |
| `DISCORD_GUILD_ID` | projectseed | |
| `DISCORD_REMINDER_CHANNEL_ID` | projectseed | Text channel the reminders post to |
| `PSEED_COHORT_SLUG` | projectseed | Defaults to `alumni-mvp` |
| `PSEED_VOICE_CHANNEL_IDS` | projectseed | Comma-separated. Empty means every voice channel |
| `PSEED_REMINDER_INTERVAL_MS` | projectseed | Defaults to 60000 |
| `BOT_MODULES=...,elemental` | elemental | Beside the SHIFT modules, with their token. Any problem with the values below turns only elemental off (one log line, no value printed) |
| `ELEMENTAL_BOT_TOKEN` | elemental | Only when elemental runs alone (a rehearsal machine). Beside other modules leave it unset; a different token there turns elemental off |
| `ELEMENTAL_GUILD_IDS` | elemental | Comma-separated server IDs: the real hackathon server and the rehearsal server, each written `edition:ID` (`elemental-2026:<real>,elemental-dryrun:<rehearsal>`; a bare ID still works for the bot, but `scripts/elemental/setup-guild.ts` needs the edition). Every other server is ignored, and a SHIFT or ProjectSeed server id here is refused. The bot reads each server's edition from its `elemental_settings` row |
| `ELEMENTAL_STUDENT_HANDIN` | elemental | `on` registers `/handin`. Unset: students hand in on the web |
| `ELEMENTAL_INTERVIEW_BUTTON` | elemental | Where the 📝 บันทึกการคุย button goes under each team board pin (new pins, and old pins once per channel per process): edition keys from `ELEMENTAL_GUILD_IDS`, comma-separated (`elemental-dryrun` = the rehearsal server only), or `on` for every server. Unset, empty or `off`: nowhere. The form refuses in servers where it is off. Needs `elemental_bot_interview_add` (migration `20261204150000_elemental_interview_notes.sql`) applied first |
| `ELEMENTAL_DATABASE_URL` | elemental | The `elemental_bot` login through the session pooler: `postgresql://elemental_bot.<project ref>:<password>@<pooler host>:5432/postgres`. Any other login name refuses to start. TLS is verified against `bot/supabase-ca.pem` |
| `ELEMENTAL_CARD_URL` | elemental | Optional. The web 9:16 card endpoint (https); without it the nightly card is the pixel card |
| `ELEMENTAL_CARD_SECRET` | elemental | Required when `ELEMENTAL_CARD_URL` is set; sent as the `x-elemental-card-secret` header (and `Authorization: Bearer`) on `GET <url>?edition=<edition>&day=<YYYY-MM-DD>` |
| `ELEMENTAL_QA_URL` | elemental | Optional. The web's owner Q&A feed, `https://www.passionseed.org/api/hackathon/elemental/owner-qa/feed`. Without it the bot posts no owner Q&A. Set it with `ELEMENTAL_QA_SECRET`; a bad or lone value turns off only the Q&A posts (one log line) |
| `ELEMENTAL_QA_SECRET` | elemental | The same value as the web's `ELEMENTAL_QA_SECRET` (Vercel). Sent as the `x-elemental-qa-secret` header; never in the URL or a log |
| `ELEMENTAL_QA_STUDENT_REMINDER` | elemental | Where the owner Q&A Meet link goes out 5 minutes before each session, with the speaker's poster attached, instead of the plain 10-minute link post (HAC-120): edition keys from `ELEMENTAL_GUILD_IDS`, comma-separated (`elemental-2026` = the event server), or `on`. Unset, empty or `off`: nowhere, so today's 10-minute post is unchanged. Needs `ELEMENTAL_QA_URL` and `ELEMENTAL_QA_SECRET`; still never posts in the rehearsal server |
| `ELEMENTAL_LEARN_CHANNEL` | elemental | The learning channel (`features/learn.ts`): which servers get one post per speaker session in their `learn` channel. Edition keys from `ELEMENTAL_GUILD_IDS`, comma-separated (`elemental-dryrun` = the rehearsal server only), or `on` for every server. Unset, empty or `off`: nothing is read or posted (one log line). Needs `channels.learn` in that server's `elemental_settings`, the sessions feed and `ELEMENTAL_QA_SECRET` |
| `ELEMENTAL_LEARN_URL` | elemental | Optional. The web's sessions feed, `https://www.passionseed.org/api/hackathon/elemental/sessions/feed`. Unset: the same path on `ELEMENTAL_QA_URL`'s site. Sent the same `ELEMENTAL_QA_SECRET` |
| `ELEMENTAL_NEWS_DIGEST` | elemental | Optional, off by default. Where news gets ONE nightly digest instead of the card caption plus one bell per team (HAC-120, [`docs/hackathon/elemental-news-digest.md`](../docs/hackathon/elemental-news-digest.md)): edition keys from `ELEMENTAL_GUILD_IDS` (`elemental-dryrun` = rehearsal only), or `on`. Unset, empty or `off`: today's posts |
| `ELEMENTAL_MENTOR_DM` | elemental | Optional, off by default. `on`: mentors (adults) get Discord DMs (`features/mentordm.ts`): one per new pending talk with ✅ ตอบรับ / ❌ ไม่สะดวก buttons, and a brief 5 minutes before each accepted talk. Only to the booking's own mentor, only when `mentor_profiles.discord_user_id` is set. Unset or anything else: no mentor DMs (buttons on DMs already sent still answer). Needs migration `20261209020000_elemental_mentor_dm.sql` |

Both modules in one process need the same token; with two different bots,
run two processes.

## Elemental hackathon

`bot/src/elemental`, started by `elemental` in `BOT_MODULES`, beside the SHIFT
modules in the same container (`docs/runbooks/elemental-island.md`, section H).

- **Database.** Only `public.elemental_bot_*` functions, as the `elemental_bot`
  login, which may execute those and read no table. The bot refuses any other
  function name before it reaches the network.
- **Servers.** It answers only in `ELEMENTAL_GUILD_IDS`. The edition, role
  IDs, channel IDs, element categories and schedule come from each server's
  `elemental_settings` row (`elemental_bot_settings_get`), so the rehearsal
  server can never write into the real event.
- **Health.** Every 60 seconds it reads each server's settings; when every
  read reaches the database while the gateway is connected, it touches a
  health file: `/tmp/elemental-healthy` beside other modules (Docker does not
  read it, so Elemental can neither fail nor mask SHIFT's health), or
  `/tmp/shift-voice-healthy`, the image's `HEALTHCHECK` file, when alone.
- **Every interaction is acknowledged first** (`deferReply`, ephemeral by
  default) before any database call, so a slow night never shows "The
  application did not respond". Channel creation and canvas writes run on
  keyed queues that wait out a 429's `retry_after`.
- **Registering** (`--register-commands`) POSTs each command to each server
  in `ELEMENTAL_GUILD_IDS`, one command at a time; it never PUTs, so nothing
  else is deleted. Staff tools are subcommands of `/el`, visible only to
  members with Manage Events, which `scripts/elemental/setup-guild.ts` gives
  the Host, Helper, Mentor and Safety roles (no Server Settings > Integrations
  step). Every tool checks roles itself.
- **No DMs to students, ever.** A test (`core.test.ts`) fails if `createDM`,
  `user.send` or a DM channel appears under `bot/src/elemental` outside a
  short allowlist of adult-only DMs: `features/vcboard.ts` (staff in a team
  voice room), `features/voicedm.ts` (the voice-log notice) and
  `features/mentordm.ts` (mentors, below). Students reach staff with `/report`.
- **Mentor DMs** (`features/mentordm.ts`, `ELEMENTAL_MENTOR_DM=on`, off by
  default; founder, 2026-12-07). Every minute, `elemental_bot_mentor_dm_due`
  lists (a) new pending Elemental talks and (b) accepted talks starting within
  5 minutes. Each DM goes only to that booking's mentor at
  `mentor_profiles.discord_user_id`; no id, no DM. SQL drops any id that is a
  student's (a claimed non-staff member) in the edition. (a) shows team, time,
  topic note and ✅ ตอบรับ / ❌ ไม่สะดวก; a click runs
  `elemental_bot_mentor_answer` (the clicker must be that mentor, the talk
  still pending and to come), which applies the web's accept/decline
  transition including the `discord_room` numbering, then the DM is edited to
  show the outcome without buttons. The team channel lines still come from the
  mentor poller. (b) shows team, element, plot, voice room, room number, topic
  note, members as mentions that never ping, and the mentor-login whiteboard
  link. Each DM is claimed in `elemental_posts` (`mentor_dm_ask`,
  `mentor_dm_brief`) before it is sent. DMs closed: recorded, never retried.
  Never a student's name, school, contact or registration id; logs carry codes
  and counts only. DM buttons are the only interactions handled outside a
  server (`index.ts`), by custom id.
- **Scheduled posts** (`features/schedule.ts`, legend in `legend.ts`): every
  30 seconds each server's `elemental_settings.schedule` (Bangkok "HH:MM" per
  day) is checked. `opening_at`: the news post with the island and the /join
  and picker steps. `call_at`: the news call with the campfire voice link,
  then the island PNG and the legend (`NN · element · project`, one line per
  live team; a `legend.txt` past 6 messages) in the campfire voice channel's
  chat; not sent more than an hour late. `card_at`: the nightly card in news
  (that day's `/el card-override` image, else `ELEMENTAL_CARD_URL` with a
  10-second timeout, each one image as it is; else ONE message with two
  images: the moving landscape island `card-map.gif`, then the leaderboard
  `card-board.png`, 833 px wide so it keeps the map's shape, its top three
  teams by name (the plot number when a name is empty); the still pixel card
  if either cannot be drawn, never the board without the island), totals in
  the caption. Demo Day's post is
  split the same way.
  `nudge_at` (21:00, Sat 5 to Thu 10 Dec): one line in each live team's own
  channel that has no check-in that day (a `/checkin`, a tester entry or a
  finished lesson), never a DM and never a mention. `demo_at` (Sat 12 Dec
  12:00, the only post that day): the final card in news with a Demo Day
  caption. Each post
  and each of its messages is claimed with `elemental_bot_post_claim`, so two
  bots or a restart never post twice. A post still unsent 15 minutes after
  its time gets one staff note (mirror channel, else #reports, pinging Host).
  A day with no schedule entry posts nothing. Host tools: `/el post-now
  kind:` and `/el card-override image: day:` (no image clears it; the image is
  kept as a message in the staff channel, so set a staff channel first). The
  bot needs View Channel, Send Messages and Attach Files in news, the campfire
  voice channel's chat and the staff channel, plus Read Message History in
  the staff channel.
- **First-person bell** (`features/bell.ts`): when a team's first tester is
  counted, news gets one post, `NN · element · project` plus the island with
  that plot's lantern lit. Nothing about the tester or who logged it. Claimed
  per team (`elemental_bot_post_claim`, kind `bell`), so it rings once per
  team. If staff removed the entry before the post went, nothing is sent; a
  failed send is retried after 1, 5 and 15 minutes.
- **Judge rooms** (`features/judgerooms.ts`; Angpao, 2026-12-07, per-team
  queue 2026-12-08). A Host runs `/el judge-rooms schedule:<csv>` with one
  line per team, `room,time,channel_id,name` (`channel_id` is the team's own
  text channel, `MISSING` when it has none; the name may hold commas). The bot
  builds a "⚖️ Judging" category with one locked `⚖️ Judge N` voice room per
  room in the file, deletes the first version's empty `⏳ Waiting N` rooms, and
  posts a panel in each judge room's chat: the room's list and four buttons.
  Paid students see a judge room and who is in it but can't connect or read
  its chat. Judge, Host and the Discord role named **Staff** may enter and
  press.
  - Each team gets its own waiting room (`⏳ 1-03 Apollo`), opened by the
    clock 5 minutes before its time (never by the judge, so a running-late
    room never delays it), visible and joinable only by that team's members
    and staff (any Paid student when the team has no channel). The team is
    tagged once in its own chat when it opens.
  - **Start** / **Next**: disconnect everyone in the judge room who holds no
    staff role, then move the ⏭️ team in from its waiting room (opening it
    and tagging the team if the judge is ahead of the clock). The waiting
    room closes 5 minutes after that call, or 5 minutes after the team's own
    time if the judge called it early (in a gap or a break); until then, late
    members who join it are moved in within ~10 seconds. A team cut off within 2 minutes of
    its call counts as not pitched and goes back in the queue. One press per
    room at a time, then a 10-second cooldown.
  - **Select**: pick a team; Next calls it. Its waiting room opens again and
    the team is tagged, for a mistaken Next.
  - **List**: the queue and how many people are in each open waiting room.
  - State lives in the newest panel (its embed holds the list, who pitched
    and when, and who is next), so a restart picks up where it was; each
    press re-posts the panel at the bottom and deletes the old one. Running
    the command again keeps who has pitched (matched by team channel).
    Replies and logs carry counts and team names only.
- **News digest** (`ELEMENTAL_NEWS_DIGEST`, off by default; HAC-120): where it
  is on, the 20:30 card keeps its images but its caption becomes the digest
  (`copy/news.ts`): where teams stand, the teams whose first tester was logged
  since the last post (claimed under the bell's own claim, kind `bell`), and
  one next step with where and by when. The bell then posts nothing in news.
  The call, the nudge and Demo Day are unchanged. Details and the measured
  before/after: [`docs/hackathon/elemental-news-digest.md`](../docs/hackathon/elemental-news-digest.md).
- **Owner Q&A** (`features/ownerqa.ts`, started with the mentor door): each
  problem owner with the mentor role picks one group Q&A (30 or 60 minutes, 6
  to 9 Dec) on the web; staff host it on Google Meet. Every minute the bot
  reads the web feed (`ELEMENTAL_QA_URL`, `ELEMENTAL_QA_SECRET`; unset: off)
  and, in the event server only (never the rehearsal server), posts in every
  live team channel of the session's element (a plain mentor's session goes
  to news): at 09:00 Bangkok that day the element's sessions, and 10 minutes
  before each session its Meet link (up to 15 minutes after the start if the
  bot was down). No Meet link yet: skipped and logged once, sent once staff
  add it. With `ELEMENTAL_QA_STUDENT_REMINDER` on in the server, the
  10-minute post is replaced by ONE reminder 5 minutes before (up to 10
  minutes after the start, never after the end): speaker, time, Meet link,
  how to join, and the speaker's poster sheet attached (`posterPath` in the
  feed, fetched from the feed's own origin; a failed fetch posts without it),
  and the 09:00 list says 5 minutes. Each message is claimed
  (`elemental_bot_post_claim`, kinds `qa_day` and `qa_soon`; the 5-minute reminder claims under `qa_soon` so a session never gets both link posts), so
  restarts never post twice. No mentions, no DMs. Details and how to test
  without posting: `docs/features/elemental-owner-qa.md`.
- **Learning channel** (`features/learn.ts`, HAC-120): one message per
  speaker session (speaker, full recording, numbered short clips, Shorts
  playlist) in the server's `learn` channel (`elemental_settings` channels key
  `learn`). Off unless `ELEMENTAL_LEARN_CHANNEL` names the server; a server
  with no `learn` channel does nothing (one log line). Every 10 minutes (first
  run 30 seconds after start) it reads the web's sessions feed
  (`/api/hackathon/elemental/sessions/feed`, header `x-elemental-qa-secret`),
  which carries link keys and labels but no target URLs: every link in the
  post is the web's tracked redirect
  (`https://passionseed.org/hackathon/elemental/go/<session>/<link>?src=discord`),
  so opens are counted on the web. A session without links is skipped. Its
  own message (found by the `-# el-session:<id>` line in the channel's last
  100 messages) is edited when the text changes; a missing one is claimed
  first (`elemental_bot_post_claim`, kind `learn_session`, key
  `<session>|<channel>`), so restarts and two bots never post it twice. No
  mentions, no DMs. To test without touching a live channel: set
  `ELEMENTAL_LEARN_CHANNEL=elemental-dryrun` and give only the rehearsal
  server's settings a `learn` channel; `bot/src/elemental/__tests__/learn.test.ts`
  covers the post text, the flag and claims with no Discord at all.
- **Mentor door** (`features/mentor.ts`, HAC-104): `/mentor` in a team
  channel (members only) shows the team's accepted talks and its talks still
  to come, and books an open problem-owner or mentor time on 6 to 9 Dec for
  the TEAM (`elemental_bot_mentor_book`; the rules are in SQL: at most 2
  talks not ended yet, 1 per mentor, none at the same time). The team's
  element owners come first. Every minute the team channel gets "accepted",
  "can't make it" and a reminder 1 hour before an accepted talk; on 7 and 8
  Dec from 18:00 Bangkok, teams under 2 accepted talks get one nudge. Each
  post is claimed (`elemental_bot_post_claim`, kinds `mentor_*`). `/el
  totals` adds talks per team and the share of teams with 2 or more. The
  talk happens in a group voice room with the whole team, never a DM. The
  website tells mentors (calendar invite, LINE) from its cron
  `/api/cron/elemental-mentor-notify`.
- **Features** live in `bot/src/elemental/features/*.ts`, one file each, from
  a fixed list in `registry.ts`. A feature that fails to start is turned off
  alone; the module keeps running.

## Discord setup

Intents: `Guilds` and `Guild Voice States`, plus `Direct Messages` for
projectseed. None of them is privileged, so nothing needs switching on in the
developer portal.

Permissions: `View Channel` on the voice channels it should observe. It never
connects to voice. projectseed also needs `Send Messages` and
`Use Slash Commands` on the reminder channel. shift-quests' deep fire also
needs `Manage Channels` and `Move Members` (and the permissions its rooms set)
on the deep fire lobby's category: see "The deep fire" under SHIFT High quests.

## SHIFT voice participation

**Who is recorded.** Only students of a round in session (its 7 days include
today, Bangkok time): a non-declined application with a linked Discord
account, or a member holding the round's `SHIFT[n]` role who never linked.
Everyone else in the shared server is dropped before anything is written. The
roster refreshes every 5 minutes, so a student who links mid-session is picked
up, and a declined student's open row is closed.

**What is recorded.** `shift_voice_spans` gets one row per stretch of unchanged
state: channel, mic open (not self-muted, deafened or server-muted), screen
share (Go Live), camera, and whether the row began with entering voice. The
server's AFK channel counts as not in voice. No audio is received: "mic on"
means unmuted, not talking.

**Restarts.** A heartbeat moves `seen_at` forward on open rows once a minute,
only while the gateway is connected. On startup and on every fresh gateway
session the bot closes all open rows at their last heartbeat, then reopens rows
for whoever is in voice now. Time the bot did not see is never counted, and the
admin page ends every row at `seen_at`.

**Reading it.** `/admin/shift/voice`: per student, for a session, a day or the
whole round. Admins only.

## ProjectSeed: what it does

**Voice presence.** `voiceStateUpdate` opens and closes rows in
`pseed_voice_sessions`. Mute, deafen, stream and camera all fire the same event
with an unchanged channel, so only a channel change counts as presence.

On startup it closes every open session in the cohort and re-opens for whoever
is genuinely in voice right now. While the process is down no leave events
arrive, so an untouched open row would bank hours nobody was present for.
Shutdown closes sessions for the same reason. `pseed_voice_close_all` caps a
recovered session at four hours.

**Reminders.** Polls `pseed_due_reminders` once a minute — that RPC applies each
person's lead time and `notify_min_people`, and excludes anyone already in
`pseed_reminder_log`. Channel post first, then DMs. The log is written only
after a send resolves: a crash then resends next tick, and a duplicate ping is
better than a silently dropped one.

**`/stats`.** Ephemeral, guild-only. Someone else's hours are theirs to share,
so a public reply would turn `/stats @someone` into a way to put a quiet week on
display.

## Safeguarding constraints — not optional

`docs/project/PROJECTSEED-SAFEGUARDING.md` §4 permits bot DMs under three rules,
and the code implements all three. Do not relax them without changing that
policy first.

1. **Broadcast only, never conversational.** The bot never asks a question or
   invites a reply.
2. **Replies are refused, not read.** `dm-guard.ts` answers a DM once per hour
   with a fixed refusal. It never reads `message.content`, never stores it, and
   never surfaces it to a mentor.
3. **Anything that matters is also in the channel.** The channel post is the
   record; a DM is a convenience on top of it, never the only copy.

The reason is stated in the policy: a bot cannot groom anyone, but a Discord
bot's name and avatar are trivially copied by an ordinary account. If students
learn ProjectSeed sometimes DMs them, they lose the clean signal that a private
message claiming to be from us is always wrong.

Voice presence is behavioural data about minors. Retention and what parents are
told must be decided before this runs against a cohort containing any. For
SHIFT, `shift_voice_spans` is admin-only, never shown to students, and is
deleted with the application it belongs to. Retention: kept indefinitely for
now (decided 9 Nov 2026); revisit before the data is used for anything beyond
checking in on a student. What parents are told is still open.

## SHIFT High quests

What it is, what it stores and how to run a pilot:
[`docs/features/shift-high-quests.md`](../docs/features/shift-high-quests.md).
The short version for whoever runs the bot:

- Add `shift-quests` to `BOT_MODULES` and set `SHIFT_QUEST_DATABASE_URL`. It
  needs no extra intent: slash commands, buttons and modals arrive on the
  `Guilds` gateway connection.
- `pnpm bot:register` creates or updates its 13 commands in the SHIFT server
  (one upsert per command; other commands are left alone). `/coins` and
  `/rewards` are built but not registered while the island hides the wallet
  and the shop (`HIDDEN_COMMANDS` in `bot/src/quests/commands.ts`); registering
  removes them from the server, and taking them out of that list brings them
  back.
- Its delivery loop posts queued messages every 10 seconds and touches the
  same health file as shift-voice, so the Docker `HEALTHCHECK` covers it.
- It never reads message content and never DMs anyone who did not opt in.
  DMs it does send are content-free: the nudge ("there is an update, use
  /inbox") and the reminder, both opted into in `/settings`, and from schema
  23 the come-back DM (outbox kind `away`, below), opted into on the island
  or in `/settings`. That keeps the safeguarding rules above intact.
- Tests: `pnpm test:db:quests` needs Postgres 15 or newer, finds it on `PATH`
  or in the usual install folders (`PG_BIN=<folder>` picks one) and says how to
  install it when missing. On throwaway databases it applies every shift_quest
  migration once (then checks grants and row level security, with Supabase's
  default grants stubbed) and twice (the catalogs must match), applies wave 1
  alone once a later migration exists, and runs the database rules, island
  rules and bot flows. CI runs it on Postgres 15, the production major, in the
  `shift-quests-db` job, with the bot typecheck and `pnpm bot:smoke`.
  `pnpm test bot/src` runs the unit tests.
- P'Seed's encounter (`20261130160000_shift_quest_encounter`, `bot/src/quests/encounter.ts`): 30 minutes together in voice earns one encounter, at most 2 a Bangkok day; the เปิดกล่อง button (`handlers/encounter.ts`) opens the presser's own, rolled in the database, and answers privately with the reveal GIF. Preview the GIFs with `pnpm encounter:render` (to `/tmp/island-gacha`).
- Preview: `pnpm island:render` draws the island with the bot's renderer, no
  Discord and no database, to `/tmp/shift-island-preview.png` and prints the
  path. `--fixture full|empty|overflow`, a saved `shift_quest_island_map`
  result as a JSON file, `--out <file>`, `--thumb` (scale 1), `--no-festival`
  and `--no-pin` change what it draws.
- Students use one command, `/island`: a private picture of SHIFT Island with
  their tree, the next milestone, the season (Demo Day countdown, shared island
  goal, unlocks) and one-tap buttons. When `SHIFT_ISLAND_URL` or
  `NEXT_PUBLIC_SITE_URL` is set, the island card and the `/start` cards also
  get a "🌐 เปิดเกาะบนเว็บ" link button to the island on the website
  (`bot/src/quests/weblink.ts`); the link never carries a Discord id or
  anything a student typed. `bot/src/quests/island/render.ts` draws
  it in pure JavaScript and encodes the PNG with Node's own zlib: no extra
  dependency, no fonts or native modules, and the same map always gives the
  same picture.
- Moving pictures (`bot/src/quests/island/gif.ts`): the live post and the
  story pages are looping GIFs drawn with the website's living-island code
  (`lib/shift-island/live`, on the software canvas `pixelCanvas.ts`) and
  encoded with `gifenc`. One seamless 6 second loop: the sea, foam, the moored
  boat, one gust through the trees, and lanterns at night; no gulls or cloud
  shadows, which cannot loop that fast. Only changed pixels are encoded after
  the first frame, so a big island stays a few hundred KB. The light follows
  Bangkok time (dawn, day, dusk, night).
- `/start` before starting is the island's story (`bot/src/quests/story.ts`):
  five pages, each a moving picture and a few lines, stepped with ▶ ถัดไป,
  ◀ ย้อน and ข้าม on the same private message, with no database call. The
  pictures are the web story's panels (`components/shift/island/story/scenes.ts`)
  and are drawn once when the bot is ready. The last page holds the two ways
  in: "🏝️ ขึ้นเกาะ" (the website, when its address is set) and
  "🌱 เริ่มใน Discord". After starting, the card shows the island at dawn and
  offers 🌱 จับจองที่ดิน first.
- The art is pixel matrices in `bot/assets/island/sprites.ts` (generated with
  Codex, original). After editing a sprite, run
  `node_modules/.bin/tsx bot/assets/island/generate.ts` to refresh the PNGs and
  the contact sheet `bot/assets/island/png/_sheet.png`; the bot itself reads
  only `sprites.ts`.
- Once a week (Monday 18:00 Bangkok, while sharing is on) the bot posts the
  island to the celebrate channel with only the project names every teammate
  opted in to show.
- Live island post (schema 8, `20261111094000_shift_quest_live`;
  `bot/src/quests/live.ts`): `/admin channel kind:live` picks a text channel
  (the bot needs View Channel, Send Messages, Attach Files and Read Message
  History there; Pin Messages too, or the post works unpinned). The bot keeps
  one message there and edits it in place: the island picture (the same
  consent-shaped view as the weekly post, as a moving GIF in the light of the
  Bangkok hour; a GIF over 2 MB or one that fails to draw goes out as the
  still PNG). With a coworking channel set, the picture shows the plaza's
  campfire as the web island does (`island/firepit.ts` over
  `lib/shift-island/live/plaza.ts`): the pit, a flickering flame while anyone
  sits in the voice channel, and one figure per seat by seat order (at most 8,
  never tied to a person; the text has the exact count). The pit stays unlit
  when nobody is there or the count is not live. /island draws the same from
  what the running campfire knows, with no extra database call. Then trees and the mentor-confirmed
  milestones of the trees shown by name (quiet projects never count), the island goal, the Demo Day
  countdown, how many people sit at the campfire (a number, never names), and
  a button panel. The first row is personal: "🏝️ ของฉัน" (the /island card),
  "📜 กระดานเควสต์" (the quest card, below; its 📋 งานที่ส่งไว้ button opens
  your own open and sent work, as before), "✍️ เช็กอิน" (the island's 🔨 check-in; without a plot it
  offers 🌱 จับจองที่ดิน instead) and "🆘 ขอช่วย" (the help form). "🎁 รางวัล"
  (the /rewards card) is off the panel while the island hides the shop and
  prizes (`PANEL_SHOWN` in `live.ts`); an older post's button still answers
  until the post's next edit. The second row has "📖 วิธีเล่น" (how the island works;
  its 🌱 จับจองที่ดิน shows only to students without a project), then
  links: "🌐 เปิดเกาะบนเว็บ", "🔥 เข้ากองไฟ" (the coworking voice channel) and
  "💡 เสนอไอเดีย" (the suggestions channel, only once
  `shift_quest_live_post()` returns a `suggest_channel_id`; it does not yet,
  so the link stays off). Every panel button is one action, `sq|lp|<target>`
  (`bot/src/quests/handlers/panel.ts`), which answers only the person who
  pressed it, in a new private reply, and never edits the shared post. It
  uses the slash commands' gate: someone outside the pilot gets the same
  polite "not yet", and someone in the pilot who has not started gets the
  /start story. The post is edited about 5 seconds after every gateway
  ready (so a new release puts its buttons on the existing post right away),
  then only within a minute of something real changing on the island
  (approvals, new plots, opt-ins, roots and looks, the goal, the campfire
  count, the day count); never on a timer, and not for a new light of the
  hour. At most one edit a minute. It is not gated on sharing: setting the channel turns it
  on, clearing it stops the edits and leaves the last message as it is.
  - Finding its message after a restart: the message id is stored in the
    database (`shift_quest_live_state`) with its channel, written with a
    compare-and-set (`shift_quest_live_mark`), so two overlapping processes
    during a deploy never leave two posts (the loser deletes its own). When
    the stored message is gone (staff deleted it; the bot reads, never
    edits, the post every 10 minutes to notice) or no id was stored, the bot
    first adopts its own pinned message carrying the "🏝️ โพสต์นี้อัปเดตเองเมื่อเกาะเปลี่ยน"
    line (or an earlier release's "🏝️ โพสต์นี้อัปเดตเองทุก 10 นาที"), and only
    then posts and pins a new one. Moving the live channel posts once in the
    new channel and leaves the old message alone. A send or edit refused
    because of the picture (the bot lost Attach Files, Discord 50013, or the
    file is too large, 40005) goes out once more without it, with the "รูปเกาะ
    วาดไม่ขึ้น" line, and logs once. Any other Discord error posts nothing and
    is logged once.
  - Below schema 8 the bot runs without it and logs `live post off`.
- `/admin channel kind:suggest` picks the suggestions forum (a text channel
  works too). It is refused unless a student role (or @everyone while no
  student role is set) can see the channel and post in it, so the website's
  link never opens a staff-only room. The bot never posts there; the website's island ⋯ menu links to
  it (schema 8). Both kinds are new command choices: run `pnpm bot:register`
  once after deploying them.
- Player, economy, island news and consent (schema 9,
  `20261111095000_shift_quest_player`). New and changed admin commands, so run
  `pnpm bot:register` once after deploying:
  - `/admin island action:status|consent-on|consent-off|digest-on|digest-off|digest-hide|digest-show|consent-reset`
    (`plot:` and an optional `reason:` for hide and show; `user:` for
    consent-reset). Parent consent is
    required by default: until a student's parent agrees (or a student 20 or
    older confirms their own age, or the website imports their SHIFT consent),
    their team's name stays off other students' maps, the weekly and live
    posts and the AI news, shares and community help posts are refused, and
    they cannot redeem. AI news always needs the island's own AI line (a
    parent's tick, or the student's own age confirmation), even with
    consent-off; SHIFT imports never carry it. A parent's no (declined or
    withdrawn) stays until an admin runs `consent-reset user:@student` after
    talking with the family; the audit log keeps the earlier answer.
  - The daily island news post is claimed before it is sent (no double post
    after a restart) and re-rendered for 7 days: when staff hide a team, a
    parent withdraws or a member stops showing the name, the bot edits the
    message within 5 minutes (a post with no team left says it was taken down).
  - `/admin catalog` takes `min_stage:` (0 to 7) and `requires_community:`;
    the redeem function enforces both and the shop shows them as lock reasons.
  - `/admin award kind:taught|helped user:` opens a reason form and gives the
    published `taught-next-shift` or `helped-most` staff award (capped, never
    to yourself, only to a student with consent).
  - The daily island news post (`bot/src/quests/digest.ts`): once a day, in
    the live channel or the celebrate channel when live is unset, no pings,
    only teams that opted in and have consent, while `digest-on`. The
    summaries come from the website's cron (`/api/cron/shift-island-digest`,
    18:00 Bangkok), which needs `CRON_SECRET`, `SHIFT_QUEST_DATABASE_URL` and
    `ANTHROPIC_API_KEY` on Vercel. Below schema 9 the bot runs without it.
    Once a news channel is set (schema 19) it posts nothing of its own.
  - The nightly island news (`bot/src/quests/news.ts`, schema 19): one card
    every evening at 20:00 Bangkok in the news channel (`/admin channel
    kind:news`, a text or announcement channel): the night island picture,
    island-wide totals (check-ins and campfire rounds with no number for 1 or
    2, approvals and stages grown, never minutes), the Demo Day countdown, a
    lore line, and the AI lines of eligible teams when there are any. It
    needs no website, cron or key. Claimed, sent and marked once a day; the
    AI lines are kept true for 7 days by edits that re-attach the same
    picture. Never a ping, a DM or a crosspost. Below schema 19 the bot runs
    without it. From schema 20, when no card is recorded by 22:30 Bangkok,
    the database queues one note a night for the staff channel (outbox kind
    `news_missed`, the day only), by about 22:40: what to check is the bot's
    View Channel and Send Messages in the news channel, else the bot's
    `nightly island news` log lines (the bot offline at 20:00). A failed
    send is retried until midnight, so a fix before then may still post the
    card. Below 20 the check re-reads the
    schema every 5 minutes, so deploy the bot first, then apply
    `20261118140000_shift_quest_island_news_missed.sql`; no restart needed.
  - The campfire call (`bot/src/quests/call.ts`, copy in `callCopy.ts`,
    schema 21, `20261118150000_shift_quest_campfire_call`): every day at
    18:50 Bangkok, one call in the news channel: the fire lights at 19:00.
    It pings the student roles once, on the send only (never users,
    `@everyone` or `@here`; edits never ping), while `/admin feature
    campfire_call_ping` is on; `/admin feature campfire_call` switches the
    whole call off (both on by default). It is edited through the evening
    (lit, the guest, embers) at most once a minute, and yesterday's call is
    deleted when today's is recorded. Claimed, sent and marked once a day; a
    stale claim it cannot check (no Read Message History) sends nothing, so
    nobody is pinged twice. It posts only when students can see and join the
    campfire voice channel and the bot can post in its chat. While a SHIFT
    cohort round is in session (`roundsInSession` in
    `lib/shift/voiceWindow.ts`) it sends no call and makes no drop, and the
    latest call becomes the paused note. During a season an evening guest
    comes for the 19:25 to 19:30 rest: every 30-second check in it that can
    read the room passes the ids there (`campfire.present()`, the voice
    cache; empty when nobody sits there) to `shift_quest_campfire_seen`, and
    the database keeps which teams were there (no member, no time). The
    first check from 19:30 calls `shift_quest_campfire_drop`, which settles
    the night once: one roll per team, rows deleted the next day (when the
    database is not at 19:30 yet, that check passes the room as the rest's
    last). A night the bot missed more than a minute of answers a team it
    never saw `unseen`, never `away`. When the
    founder or a mentor (an admin or reviewer member) is in the room at any
    check of the rest, they are that night's guest: the call and the round
    messages name them (`คืนนี้ <name> มาเป็นแขกที่กองไฟ`, two at most) and
    the drop gives the 2 staff-night looks; logs say only how many names.
    The round
    messages show the guest and how many teams got a look (never which); 🎁
    (`rd_guest`) answers privately about the presser's own team. The send
    carries a nonce Discord enforces (`callNonce`), so a POST discord.js
    retries never posts or pings twice. `/admin feature campfire_call off`
    edits the latest call into a paused note within 30 seconds. Below
    schema 21 the loop only
    re-reads the version each check, so deploy the bot first, then apply the
    migration; no restart needed. The bot needs, in the news channel, View
    Channel, Send Messages, Read Message History and (unless the student role
    is mentionable) Mention @everyone, @here and All Roles; in the campfire
    voice channel's chat, View Channel and Send Messages.
- Campfire rounds (`bot/src/quests/rounds.ts`, buttons in
  `handlers/rounds.ts`, rules in `lib/shift-island/rounds-rules.ts`): while
  anyone sits in the coworking voice channel (the campfire), the bot keeps one
  message in that channel's chat on the clock: 🔥 focus from :00 to :25 and
  :30 to :55, then 🌊 rest (diffuse mode, one tip each time) to :30 and :00.
  It edits the message from focus to rest, deletes it when the next round
  posts, when a round ends with nobody left, on stop, and (its own, by the
  marker line) after a restart. 🎯 ตั้งใจ starts a work session with an
  intention; ✍️ ปิดรอบ ends it and saves a private journal entry (what was
  learned, at least 10 characters, and where it is stuck, with the help
  button when it is). No minutes are stored or shown, nobody is pinged, every
  answer is private. The bot needs Send Messages in the voice channel's chat
  (Read Message History to sweep leftovers); without it, rounds log once and
  stay off. Students learn about it from the 📖 card and the web guide
  (`/shift/island/guide`).
  - Encounters: on about one rest in three, the rest message also carries a
    moment from the island's lore (a person from the boat, a bottle on the
    shore, a gull, a mentor passing; `R.encounters` in `rounds-copy.ts`, DRAFT)
    and a button that shows its note privately: one side quest from the
    board, as the quest card's side quest card, with 🧭 take it and 🌟 send
    it. Which rest and which moment follow from the round number alone
    (`encounterAt` in `rounds.ts`), so a restart shows the same one and
    everyone at the fire sees the same lines. The quest is read from the
    presser's board when they press (`pickSide` in `handlers/board.ts`): the
    same starting place in the board's order for everyone in that round, then
    the first one that person can take, on their project's route first.
    Nothing is stored, nothing pays for being there: a side quest pays only
    through its normal mentor review.
- The deep fire, กองไฟโฟกัส (`bot/src/quests/deepfire.ts`, decisions in
  `deepfire-state.ts`, copy in `deepfireCopy.ts`, schema 22,
  `20261120120000_shift_quest_deep_fire`; design in
  `docs/designs/shift-island-deep-fire.md`): a voice room built for one
  person to work alone. Join to create: whoever joins the lobby gets a new
  voice channel, "🔥 กองไฟโฟกัส" (never their name), in the lobby's category,
  and is moved in. The room is deleted the moment it is empty; joining the
  lobby while your room stands moves you back into it. At most 40 rooms at
  once; at the cap people stay in the lobby.
  - **Locked, but visible.** A room copies the lobby's role overwrites
    (@everyone's too) with only View Channel kept, so whoever sees the lobby
    sees the room and who sits in it. Connect and the room's chat (messages,
    threads, voice messages, polls, reactions) are denied on every role and
    for the owner too; only the owner and the bot may connect; user limit 1.
    The lobby's member overwrites are not copied.
  - **The bot is the lock.** Administrators, the server owner and anyone
    with Move Members get past overwrites, so anyone other than the owner
    and the bot who is in a room (other bots too) is disconnected at once,
    straight from the voice update (never waiting behind a build or the
    heartbeat) and on every reconcile, never moved anywhere else. When
    Discord will not disconnect someone, the room is deleted, which
    disconnects everyone in it; an owner is never moved back into a room
    someone else is in. The owner leaving while someone else is inside
    disconnects them and deletes the room. Moves and disconnects check the
    voice cache first, so nobody is pulled out of wherever they went.
  - **Nothing stored per person.** The bot recognises its rooms by a marker,
    in any category: a voice channel, never a lobby, with user limit 1, a
    member overwrite for the bot's own user allowing exactly View Channel,
    Connect, Manage Channels and Move Members, and `@everyone` denied
    Connect; the owner is the room's one other member overwrite allowing
    Connect. A room stays guarded after the lobby moves, changes or is
    cleared, across restarts. It reconciles on ready, resume, a lobby
    change and every 5 minutes from the gateway caches (no new intent, no
    member fetch), at most 5 new rooms per pass. Stopping leaves every room
    as it is (it waits a few seconds at most); the next start picks them
    up. Logs carry counts and short codes only.
  - **Heartbeat.** Every 60 seconds `shift_quest_deepfire_beat(guild,
    ready)` records whether rooms can be built and answers the lobby. The
    web's จุดไฟ button is live only while the last beat named the current
    lobby, said ready, and is under 3 minutes old. Never ready while the
    gateway is disconnected. A Discord 50013 (missing permissions) stops
    building, and the next beat says not ready, then checks again. The
    heartbeat runs beside the work on the rooms and gives up on the
    database after 20 seconds. Below schema 22 the module
    only re-reads the version each beat (while connected), so deploy the bot
    first, then apply the migration; no restart needed.
  - **Setup.** Make a voice channel inside a category (for example
    "🔥 จุดกองไฟโฟกัส"), visible and joinable by students, with no user limit.
    Give the bot, on that category: View Channel, Connect, Manage Channels,
    Move Members, plus every permission a room sets (Speak, Video, Use Voice
    Activity, Send Messages, Send Messages in Threads, Create Public Threads,
    Create Private Threads, Send Voice Messages, Create Polls, Add
    Reactions; Discord lets a bot set only permissions it holds there), and
    View Channel, Connect, Manage Channels and Move Members on the lobby
    itself. Then `/admin channel kind:deepfire channel:<the lobby>`. It
    refuses a channel that is not a plain voice channel, has no category,
    where the bot lacks any of these (unknown counts as missing), that
    students cannot see and join, or that is the campfire's coworking
    channel. Clear
    it with `/admin channel kind:deepfire` and no channel. Leave room for the
    rooms: Discord allows 50 channels per category. No rounds, chimes, music
    or bot messages in a room, and the evening guest never counts the rooms.
    In SHIFT cohort weeks shift-voice records voice time in every channel,
    these rooms included.
- P'Seed, the island's host (`bot/src/quests/island/host.ts`, grids from
  `lib/shift-island/seed-art.ts`, the same character as Career Radar's guide):
  its portrait sits beside the first line of the cards it speaks in (the
  update round, every DM, 📖 how the island works, the work rooms post), and
  in the SHIFT server the bot's nickname and avatar are P'Seed
  (`SHIFT_BOT_IDENTITY`). Cards use the cozy island's accent colours
  (`TONE_COLORS` in `view.ts`): leaf green, lamp gold, walnut.
- Work rooms (`bot/src/quests/handlers/workrooms.ts`, copy in
  `workroomsCopy.ts`): time together in any voice room counts on the island
  (`together.ts`), and `/admin workrooms` makes it easy to find a room.
  `action:preview` (the default) shows what exists, what would be created and
  P'Seed's pinned post, and changes nothing. `action:create` adds the
  "ทำงานด้วยกัน" category and its voice rooms, each only when missing by name
  (run it again and nothing is added; existing channels are never changed),
  allowing the student roles (and an optional `staff_role:`) to see, join and
  speak, never denying @everyone and with no user limit, so a room is never
  private or 1:1. Needs Manage Channels, View Channel, Connect and Speak
  server-wide. `action:post channel:<text channel>` posts the how-it-works card
  and pins it, or edits the bot's own pinned card there (found by its marker
  line). A new subcommand: run `pnpm bot:register` once after deploying.
- The come-back DM (`bot/src/quests/away.ts`, copy `AWAY_DM` in `copy.ts`,
  schema 23, `20261121090000_shift_quest_away`; design in
  `docs/designs/shift-island-away.md`): a student who said yes (on the
  island's one-line strip, its ตั้งค่า, or the 🌱 button in `/settings`) gets
  one short DM after a stretch away from the island. It is a pointer, never a
  question (safeguarding §4): a title, one line, one "🌐 เปิดเกาะบนเว็บ" link
  button (no interaction), why it came and where to turn it off, and "the bot
  does not read or answer private messages". No question, no day count, no
  project. Without an island address (`SHIFT_ISLAND_URL` or
  `NEXT_PUBLIC_SITE_URL`) it fails permanently and nothing is sent. The
  question about why lives on the island, in a card the website opens once
  when anyone comes back; its answers are read by admins without names,
  never by mentors. The database decides everything: each minute the
  delivery loop calls `shift_quest_enqueue_away()` (students only, onboarded,
  never resting or waiting on a review of their own quest or their team's
  milestone, at most one per stretch and per 14 days, queued at the set hour,
  17:00 Bangkok by default, during a season; time on hold and the break
  between seasons never count as time away, and a mentor's decision or the
  end of a rest starts a fresh stretch), and the claim drops a come-back DM
  outside 09:00 to 19:59 Bangkok or for someone who came back (or whose hold
  ended) meanwhile. `/admin feature away` turns the whole
  feature on (off by default; it shows in `/admin status` from schema 23).
  Below schema 23 the loop only re-reads the version each minute and starts
  by itself once the migration is applied; `/settings` shows the line only
  from 23, while the switch is on (or, while it is off, to a student who said
  yes, offering only "off", so a yes can always be taken back), and never to
  staff. A new command choice:
  run `pnpm bot:register` once after deploying.
- Quest card (`bot/src/quests/handlers/board.ts`, copy `QB` in
  `island/copy.ts`): "📜 กระดานเควสต์" on the island card and the live post's
  panel shows the website's quest board in Discord, read with the same
  `shift_quest_board(actor)`: the next main quest for the tree (and your other
  open main quests), the community quests (milestones 6 and 7), and the side
  quests, one line each with its state (tile states from
  `lib/supabase/shift-quests/board.ts`, the web board's own). Actions where
  Discord already has them: 🌟 sends a main quest (the island's milestone
  picker), the menu opens a side quest with 🧭 รับเควสต์นี้
  (`shift_quest_side_choose`, then the quest as 📋 shows it) and 🌟 ส่งงานเลย
  (`shift_quest_side_submit`: proof and the quest's question), 📋 งานที่ส่งไว้
  stays one tap away, and "🌐 กระดานบนเว็บ" opens `/shift/island?at=board`,
  which opens the board sheet (`islandBoardUrl` in `weblink.ts`; only when the
  island's address is set). The bot already holds these functions (the grant
  loop of `20261111090900`); no migration, no new command.
- Roots (schema 10, `20261113090000_shift_quest_roots`;
  `bot/src/quests/island/roots.ts`): reflections grow a tree's roots, drawn
  over its soil in the live post and the /island picture (`roots_1` to
  `roots_3` in `bot/assets/island/sprites.ts`). A journal note with at least
  10 characters of what was learned counts, at most 3 per member per Bangkok
  day, written for the project by someone still on it; level 1 is 1 to 4, 2 is
  5 to 14, 3 is 15 or more. Only trees every member agreed to show (with
  consent) get roots; a plain plot never does. Stages, coins and shop gates
  do not change. The bot reads `shift_quest_island_roots()` only from schema
  10; below it, or when the read fails (logged once), trees have no roots.
  From schema 11, the ephemeral /island picture uses
  `shift_quest_island_my_roots(actor)` for the caller's own tree even when
  quiet, falling back to the public value on error. The live post stays public.
  No new command.
- Try it locally: `bot/quests-sandbox.sh` (a test Discord server and a test bot
  token; never the SHIFT server). Coins are on: `bot/scripts/economy-seed.ts`
  applies the DRAFT economy from `lib/content/shift-island-economy.ts` (reward
  rules pinned on the main, community and side quests, the shop ladder with its
  stage and community gates, the terms) on every build; `--rewards` is kept for
  old commands and does nothing more. With schema 9 it also keeps parent
  consent required, gives neighbours A, B and D adult consent (so their names
  show), leaves your admin account without consent (to try the flow), and
  turns island news on with fixed sample summaries (model `sandbox-sample`,
  not AI output).
  `--db-only` needs no Discord credentials and keeps the database up until
  Ctrl-C. It prints a hash of the shift_quest migrations and refuses a sandbox
  built from other ones, an unfinished build or another admin;
  `bot/quests-sandbox.sh --reset` wipes it and builds it again.

