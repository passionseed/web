# Elemental hackathon: runbook

How to set up, rehearse and run the Elemental island for the Elemental
hackathon (opening Fri 4 Dec 2026 19:00, Demo Day Sat 12 Dec; dates in
`components/hackathon/poster/elemental/facts.ts`) on Discord and
passionseed.org. Do the steps in order and tick each box. Every step says
what to run and what you should see. The exact Wed 2 Dec sequence, with who
runs each step and the words Big says first, is
[`elemental-wed-2-dec.md`](elemental-wed-2-dec.md).

Background: [`bot/README.md`](../../bot/README.md) ("Elemental hackathon",
"Deploying"), [`docs/features/whiteboard.md`](../features/whiteboard.md) (boards
and project canvases). The rehearsal checklist is
[`elemental-dry-run.md`](elemental-dry-run.md).

**How the pieces fit (founder decisions 2026-11-30).**

- **Identity.** A paid student gets in by pressing **Connect Discord** on
  their own paid page (`/hackathon/join/<token>`). That links the sign-up to
  their PassionSeed account, adds them to the Elemental server with the Paid
  role (`ELEMENTAL_DISCORD_ROLE_ID`), and now also makes them an island member
  (`elemental_sync_member_from_registration`). Nobody types a code. `/join`
  codes stay only as a staff fallback (section J).
- **Teams.** Teams are the ones students made on the web
  (`hackathon_event_teams`). `scripts/elemental/import-teams.ts` puts each one
  on the island with its element (section I). Solo students stay unteamed:
  `/el unteamed`, then `/el team-create`.
- **Bot.** No second Discord application or container. The Elemental module
  runs inside the existing SHIFT bot (`passionseed-discord-bot`), with the same
  token the web already uses to add students to the Elemental server. It
  answers only in `ELEMENTAL_GUILD_IDS` (the real server, edition
  `elemental-2026`, and a rehearsal server, edition `elemental-dryrun`), never
  in the SHIFT server. It reaches the database only as `elemental_bot`, which
  may call `elemental_bot_*` functions and read no table.
- **Elements lock at the import.** A team may change its own element until
  Fri 4 Dec 18:00 (`facts.ts` `teamElementLocksAt`; the web route answers 409
  after that), then staff only. Every team with no element at 18:00 gets one
  from staff, balancing team counts across elements:
  `import-teams.ts --dry-run` proposes it (section I).
- **Nights.** The campfire call (19:55) and the nightly card (20:30) run every
  night from the opening to hand-in, Fri 4 to Thu 10 Dec. From Sat 5 to
  Wed 9 Dec, at 21:00, each team with no check-in that day gets one line in
  its **own team channel** (never a DM, never a mention). No nudge on Thu
  10 Dec: hand-in has closed at 18:00 by then. Then one Demo Day
  post in news on Sat 12 Dec at 12:00. Nothing on Fri 11 Dec.
- **Hand-in** is on the web (by Thu 10 Dec 18:00). The bot's `/handin` is not
  registered (`ELEMENTAL_STUDENT_HANDIN` unset). **Lessons**
  (`/hackathon/island/learn`) are off (`ELEMENTAL_LESSONS` unset).
  **Healing** stays off. The **web card** is not built (`ELEMENTAL_CARD_URL`
  unset), so the nightly card is one message with two images: the moving
  island map and the leaderboard PNG.

**Never paste a secret on a command line**: it stays in your shell history.
Read it into a variable instead, which prints nothing:

```bash
read -rs NAME && export NAME     # paste, press Enter
```

## Timeline

| When | Who | What | Section |
|---|---|---|---|
| Tue 1 Dec | Big | Section D only: the bot's permissions in both servers (and the invite click for the rehearsal server) | D |
| Tue 1 Dec | agent | `setup-guild.ts` dry run on both servers; tell Big anything section D still misses | E |
| **Wed 2 Dec, after Big's go** | agent | Merge; migrations; bot password; Discord setup; seed (boards made); `bot.env` and one redeploy; register commands; members and a team dry run; web release | B to I, [Wed plan](elemental-wed-2-dec.md) |
| Thu 3 Dec 19:00 | Host + 30 people | Rehearsal in the rehearsal server, [checklist](elemental-dry-run.md), then `/el dryrun-cleanup` | K |
| Thu 3 Dec night | agent | Fix list; `sync-members.ts`, `import-teams.ts --dry-run` (balanced proposal for teams with no element) | I |
| **Fri 4 Dec 18:00**, after Big's go | agent | Team elements lock; last sync and import, with the staff elements | I |
| Fri 4 Dec 19:00 | bot | Opening post in news | L |
| Sat 5 Dec 10:15 | agent | One more sync and import: web team changes close at 10:00 (`facts.ts` `teamChangeClosesAt`); it only adds | I |
| Fri 4 to Thu 10 Dec, 19:30 | Host | Pre-flight and fallbacks, every night | M |
| Fri 4 to Thu 10 Dec, 19:55 and 20:30 | bot | Campfire call with the legend; the nightly card | L |
| Sat 5 to Wed 9 Dec, 21:00 | bot | Check-in nudge in each team channel with no check-in that day | L |
| Sat 12 Dec 12:00 | bot | The Demo Day post in news | L |
| After `retention_until` | founder | Purge | N |

## Founder's hands-on list

Only two things need Big's own hands. Agents do everything else, each
outward step only after Big's go ([Wed plan](elemental-wed-2-dec.md)).

1. **Section D, in both Elemental servers.** Give the bot's role the
   permissions in section D and drag it above Paid. In the rehearsal server,
   first click the invite link (same application). Tue 1 Dec.
2. **Paste one admin database URL** (Supabase **Connect** panel, session
   pooler, user `postgres`) into the secret card an agent opens on Wed. It is
   read from a file and never printed or saved in the repo.

Big also says the go words in the Wed plan (merge, migrations, deploy,
Discord setup, imports) and makes the calls at the end of this file.

## A. Local run (no Discord, no production)

This proves the whole chain on your own machine. Discord is faked; the
database is a throwaway Postgres that is removed at the end. You need Docker
running, or Postgres 15 or newer.

```bash
pnpm install --frozen-lockfile
pnpm test:db:elemental                     # the SQL tests (migrations applied twice)
pnpm test:elemental:integration            # bot, scripts, bridge, on real Postgres
ELEMENTAL_E2E_OUT=/tmp/elemental-e2e \
  pnpm test:elemental:integration bot/src/elemental/__tests__/e2e.int.test.ts
```

`/tmp/elemental-e2e/` then holds `card.png`, `campfire-island.png`,
`legend.txt` and `posts.json`. If the card hash test fails after a deliberate
change to the card, the island art or the slot pool, look at `card.png` and
update `CARD_SHA256` in the test.

The shared bot's smoke check (placeholders only; no Discord, no database):

```bash
BOT_MODULES=shift-voice,elemental DISCORD_BOT_TOKEN=stub DISCORD_SHIFT_GUILD_ID=700000000000000001 \
SHIFT_VOICE_DATABASE_URL=postgresql://shift_voice_bot:stub@127.0.0.1:5432/postgres \
ELEMENTAL_GUILD_IDS=800000000000000001,800000000000000002 \
ELEMENTAL_DATABASE_URL=postgresql://elemental_bot:stub@127.0.0.1:5432/postgres \
  pnpm -s bot:smoke --env
```

## B. Migrations (production, Wed 2 Dec, only after the founder says go)

Five files, all additive and idempotent, all after `main`'s newest
(`20261201220000_shift_quest_talk.sql` on 1 Dec; renamed from `202612012100xx`
when it landed). CI's `elemental-sql` job checks the order.

- `20261201230000_elemental_core.sql`
- `20261201230100_elemental_testers_canvas.sql` (`handin_due_at` Thu 10 Dec 18:00)
- `20261201230200_elemental_lessons.sql`
- `20261201230300_elemental_team_element.sql` (a nullable `element` on `hackathon_event_teams`)
- `20261201230400_elemental_registration_bridge.sql` (member sync and team import)
- `20261202190000_elemental_team_boards.sql` (one private board per team; PR #530, before the Fri 4 Dec import)

If `main` gains a later migration before the merge, rename these to sort
after it (CI fails until you do).

- [ ] The PR is green (including `elemental-sql` and `elemental-int`) and merged.
- [ ] From a **clean checkout of `main`** linked to production:

```bash
git status                       # nothing to commit
supabase db push --dry-run       # must list exactly the five files above
supabase db push
```

Anything else listed: stop, unless it is another main migration still
waiting for its own push. On 1 Dec those were `20261201200000` to
`20261201200300` (#479, #480, #489, #490, "needs db push"), and possibly
`20261201205000` (#451) and `20261201220000` (#496); they push first
under their own go, or together only if Big says so. **Push before the web
release** (the Wed plan's order: merge, migrations, release): Connect Discord
now waits for the island's answer before it adds anyone to the server, so a
production web with this code and without these five says "try again or
contact staff" and adds nobody (pressing again after the push works). Once
they exist and before `seed.ts` (no edition yet), it adds students as before.

**Team voice rooms (later, `20261202170000_elemental_team_voice.sql`).**
Additive: two nullable columns on `elemental_teams` (the voice room and the
bot's creation record for it), `elemental_bot_team_set_voice`,
`elemental_bot_teams_with_rooms`, and voice ids in the team the bot reads,
`elemental_bot_team_get` and `/el dryrun-cleanup`. Push it (same steps,
`--dry-run` lists only it) **before** redeploying the bot with voice rooms:
a bot without the migration logs `elemental_bot_team_set_voice` errors and
makes no room it can record. A bot from before it keeps working after it.
Within 5 minutes of the new bot starting, its audit gives every active team
its voice room (one Discord create each, on the channel queue).

## C. The bot's database login (right after B)

The migration creates `elemental_bot` without LOGIN. With an admin URL
(Supabase **Connect** panel, user `postgres`):

```bash
read -rs ELEMENTAL_ADMIN_DATABASE_URL && export ELEMENTAL_ADMIN_DATABASE_URL
openssl rand -hex 32             # copy it into your password manager
read -rs ELEMENTAL_BOT_PASSWORD && export ELEMENTAL_BOT_PASSWORD
pnpm exec tsx scripts/elemental/set-role-password.ts --check   # before: "LOGIN off"
pnpm exec tsx scripts/elemental/set-role-password.ts
pnpm exec tsx scripts/elemental/set-role-password.ts --check   # "Check passed."
```

- [ ] The output says `exposure outside elemental_bot_*: none` and the two
      function counts are equal. A `warning:` list of definer functions that
      anon can execute too (main's `is_admin`, `can_access_classroom` and
      others, 26 on 1 Dec, all through PUBLIC) is expected and does not
      block: `elemental_bot` gains nothing from them that anon lacks.
      Revoking them is main's own follow-up, never this step.
- [ ] The URL for `bot.env`:
      `postgresql://elemental_bot.<project ref>:<password>@<session pooler host>:5432/postgres`.

The module keeps its own least-privilege login (it never uses the SHIFT
roles), so a bug in it can only call `elemental_bot_*` functions.

## D. The bot in both Elemental servers (Big, Tue 1 Dec)

The SHIFT bot's application is already in the real Elemental server. Invite
it to the **rehearsal** server too (OAuth2 URL generator, scopes `bot` and
`applications.commands`). No privileged intent is needed. In **both**
servers it needs these permissions (integer `2252188813478992`;
`scripts/elemental/setup-guild.ts` holds the same list, prints it in
`--help`, and changes nothing while one is missing):

| Bot permission (server-wide) | Why |
|---|---|
| Manage Roles | Paid and element roles; channel overwrites on team channels |
| Manage Channels | Create, rename, move, lock and (rehearsal) delete team channels and their voice rooms |
| Manage Events | So it can give the staff roles Manage Events, which is what shows them `/el` (section E) |
| View Channels, Send Messages, Read Message History | Posts, invites, the picker; re-reading pins and card-override images |
| Embed Links, Attach Files | `/report` embeds; the island, card and legend file |
| Create Public Threads, Send Messages in Threads | One `/tester` mirror thread per element in the staff channel |
| Create Private Threads | `#start-here` and `#news` deny it to students; a channel overwrite may only deny what the bot holds |
| Connect, Speak, Use Voice Activity | The campfire call, the stage and the mentor rooms allow these to Paid and staff; team voice rooms allow them to the team and deny Connect to staff. Without them the bot makes no team voice room |
| Pin Messages | The team welcome and the canvas link pins |
| Move Members | The team panel's 👢 kick: disconnects people who are not on the team from its voice room. Not in `setup-guild.ts`'s list (it is not needed to set the server up); without it the kick still locks the voice room and tells the team to ask staff |
| Add Reactions, Use Application Commands | A channel overwrite may only grant what the bot holds |

- [ ] **Drag the bot's role above Paid** (Server Settings > Roles). Roles the
      bot makes itself (the element roles, and the staff roles if missing) land
      below it on their own. The web already gives Paid with this bot, so in
      the real server it may already be above.

None of this changes anything in the SHIFT server.

## E. Both servers: roles, channels, categories (an agent, by script)

`scripts/elemental/setup-guild.ts` does this section through the bot's own
API access. It is a **dry run unless `--apply`**, it refuses the SHIFT server
(`DISCORD_SHIFT_GUILD_ID`, and refuses to run when that is unset), it takes
only a `--guild` listed in `ELEMENTAL_GUILD_IDS` (the same value as
`bot.env`), with each server **bound to its edition**
(`elemental-2026:<real id>,elemental-dryrun:<rehearsal id>`). `--edition` is
required and must match that binding, the web's real server
(`ELEMENTAL_DISCORD_GUILD_ID`) is never set up as the rehearsal, and the event
edition is only ever that server, so a rehearsal setup cannot reach the live
server. It changes nothing while the bot lacks a section D permission
(`refused: The bot's role is missing: ...`), it only creates what is missing
and sets the overwrites below, never deletes or renames anything, and prints
the ids `seed.json` needs. Run it from a checkout with `.env.local` (the bot
token and `DISCORD_SHIFT_GUILD_ID`):

```bash
export ELEMENTAL_GUILD_IDS=elemental-2026:<real id>,elemental-dryrun:<rehearsal id>
pnpm exec dotenv -e .env.local -- tsx scripts/elemental/setup-guild.ts --guild <rehearsal id> --edition elemental-dryrun
pnpm exec dotenv -e .env.local -- tsx scripts/elemental/setup-guild.ts --guild <real id> --edition elemental-2026 --paid-role <the web's ELEMENTAL_DISCORD_ROLE_ID>
# after Big's go, the same with --apply; run it again: it should plan nothing
```

It finds an existing role or channel by name (`--role KEY=ID`, `--channel
KEY=ID`, `--category ELEMENT=ID` adopt one by id). For the real server it never
makes a Paid role: Paid is the web's `ELEMENTAL_DISCORD_ROLE_ID` (from
`--paid-role`, or from that env when `ELEMENTAL_DISCORD_GUILD_ID` is the same
server), otherwise students connect on the web, get one role, and the bot
checks another. A `refused:` line names any section D permission still
missing; a warning says when the bot's role is below Paid.

**Roles.**

| Role | Who | Sees |
|---|---|---|
| Host | the founder and event leads | Everything; every `/el` tool |
| Helper | Helpers | Team channels, the staff mirror channel |
| Mentor | Mentors | Team channels, the staff mirror channel |
| Judge | Judges | Neither team channels nor the mirror |
| Safety | Safety staff | `#reports`; `/el whois` |
| Paid | Given by the web's Connect Discord (real server); by `/join` (rehearsal, staff fallback) | The event channels |
| Water, Earth, Air, Fire, Aether | Given by the picker | Nothing extra; a label |

Host, Helper, Mentor and Safety get **Manage Events**: `/el` is registered
visible only to members with it, so nobody opens Server Settings >
Integrations. Every `/el` tool still checks the member's roles itself.

**Channels** (keys are what `seed.json` calls them):

| Key | Channel | Who sees it | The bot needs there |
|---|---|---|---|
| `start_here` | `#start-here` | @everyone (read only) | Send (picker) |
| `news` | `#news` | Paid and staff; only staff and the bot post | View, Send, Attach Files |
| `campfire` | `campfire` **voice** channel | Paid and staff | View, Send, Attach Files |
| `mirror` | `#staff-testers` | **Host, Helper, Mentor only** | View, Send, Create Public Threads, Send in Threads, Read History, Attach Files |
| `reports` | `#reports` | **Safety and Host only** | View, Send, Embed Links |
| `stage` | `เวที` **stage** channel, in the event category | Paid listen; Host, Helper, Mentor, Safety and Judge speak | View, Send, Read History (not in `seed.json`) |
| `questions` | `ถามเจ้าของโจทย์` **forum**, in the event category, tags น้ำ ดิน ลม ไฟ อีเธอร์ | Paid and staff: read, post, answer, react | View, Send, Send in Threads (not in `seed.json`) |

Staff made `เวที` and `ถามเจ้าของโจทย์` by hand; the script finds them by
name (or `--channel stage=ID`, `--channel questions=ID`), sets the
overwrites above, adds any element tag the forum lacks and keeps every tag
already there. It never renames or moves them; it warns when one is not in
the event category (the category `#start-here` is in). The bot does not
read them, so they are not in `seed.json`.

**Mentor rooms.** A "Mentor rooms" category with voice channels `mentor-1` to
`mentor-6`, for booked mentor talks (the owner page's "ห้อง Discord ที่ N" is
`mentor-N`). Paid, Host, Helper and Mentor see and join them; a Judge alone
does not; never a private room, since any Paid student can walk in. Their ids,
in order, go in `seed.json` as `channel_ids.mentor_rooms`; the bot reads them
as `settings.mentorRooms` (room N is entry N - 1).

**Categories.** One private category per element, "Water teams" and so on
(@everyone denied View). The bot makes one text channel per team in them,
named after the team's project (a lowercase slug, Thai kept, e.g.
`rain-catcher`; two teams with the same name both get their plot as a suffix,
`rocket-03`), with the plot name (`fire-07`) in the channel topic so staff can
still find a team by plot. A rename (`/el team-rename`) renames both rooms at
once; the 5-minute audit catches any other rename. Each channel has its own
overwrites (the team, Host, Helper, Mentor), and next to it a **voice room**
named after the project as typed: only the team's students may connect
(at least 2; with fewer it is locked to the bot). Host, Helper and Mentor
may join every team's voice room, locked or not (Big, 2026-12-06), and a
Judge does not see it. **Safeguarding exception, decided by Big:** there is
no presence guard, so an adult can end up in voice with a single student.
A
category holds 50 channels, so **25 teams** now that each has two. If an
element passes 25 teams, make a second category for it ("Fire teams 2",
@everyone denied View, the bot's overwrite as the first) and add its id
after the first in that element's `element_category_ids` (section G). The
script warns if anyone outside this plan can see a private channel.

**Team room panel (Big, 2026-12-04).** The bot pins one control panel in each
team channel. Only that team's members (and Host or Safety) can press it;
every answer is private, except the one line a voice press posts.

- The text channel is **always private** to the team and its staff (Big,
  2026-12-06): other teams never read a team's chat. Only the voice room
  opens. A text channel still holding the Paid overwrite from the old text
  toggle is closed by the next channel audit.
- 🔒/🔓 voice lock (Big, 2026-12-05): **unlocked** lets every Paid student
  join the voice room. Staff rules do not change: Host, Helper and Mentor
  may always join, Judges and Safety never see it. Locked is
  the default and means only the team can connect. The state is the Paid
  role's overwrite on the voice room (no database flag), so syncs and the
  audit keep it. A staff account that also holds Paid gets a member
  overwrite that keeps it out (Judge, Safety), but only if it is linked as
  staff (`/el link`), so **staff accounts should not hold Paid**.
- 📣 Call staff (Big, 2026-12-06): any team member may press it. The bot
  posts in the staff mirror channel (else #reports), pinging the Host,
  Helper and Mentor roles with a link to the team's voice room. The first of
  them to press 🙋 ฉันรับเอง takes it: the button goes, and the team chat
  says who is coming. One call per team every 3 minutes. Needs `mirror` or
  `reports` in `channel_ids`, or the team is told the call failed.
- 👢 kick outsiders (Big, 2026-12-05): any team member may press it. It
  locks the voice room first, then disconnects everyone in it who is not on
  the team (needs Move Members, above).
- Each voice press posts one line in the team channel saying who pressed it
  (a mention that never pings), and the pinned panel shows the new state.
  Older pinned panels (with the old text toggle, or without the voice
  buttons) are updated in place by the channel audit, once per team after
  the bot restarts.
- 🧭 element picker (optional): the same move as `/el team-set-element`
  (new plot, category, board). It locks once the team has run `/handin`;
  after that only `/el team-set-element` can change it.

## F. Element boards (made by seed.ts)

At most 15 teams per board. With `"boards": "auto"` in `seed.json`, `seed.ts`
reuses each element's boards already seeded for that edition, else makes one
whiteboard per element ("Elemental Fire 1", "Elemental rehearsal Fire 1"; link
access edit), owned by `board_owner` (the staff account's user id or sign-in
email). If an element passes 15 teams, make another board and list the ids for
that element instead of `"auto"`.

### F2. Team boards (made by the bot, from 20261202190000_elemental_team_boards.sql)

Each live team gets its own private board, `Elemental water-03`, the first
time the bot syncs its team channel (on the Fri 4 Dec import, or any later
team). Nothing to run. The board holds one frame with six columns of
fill-in notes, from finding the people the team helps to whether they want it
(`lib/elemental/board/frame.ts`), and is linked as the team's canvas, so
`/tester` notes land in its ให้เขาลองใช้ column with no `/canvas link`; the
link is pinned in the team channel. The element boards above stay: the first
one's owner owns every team board, so seed must have run.

The layout is drawn once, when the bot makes a board. A board made by an older
bot keeps its old layout, so turn team boards on only once the bot runs the
layout you want: `ELEMENTAL_TEAM_BOARDS=off` in `bot.env` holds them (no
boards made, no canvases auto-linked); remove the line and redeploy from `main`
to turn them on, and boards appear within 5 minutes.

Who is on a team board follows the team channel, re-checked every 5 minutes:

| Who | Board |
|---|---|
| The team's students (in the server, with Paid), 2 or more | Edit |
| The students of a team with fewer than 2 | View only |
| Host, Safety | Edit (to remove a note) |
| Helper, Mentor | View |
| Judge, problem owners without a staff role, other teams | No access |

- [ ] A person gets in only once they sign in to passionseed.org with Discord
      (the seat page's "เข้า Discord ด้วยบัญชีของเรา"). Staff too: every Host,
      Helper, Mentor and Safety needs that sign-in **and** an `is_staff`
      member row (`/el link` as staff). The bot logs how many people it could
      not map, never who.
- [ ] Site admins can open any board read-only from `/admin`.
- [ ] An element change (`/el team-set-element`, or the web until it closes)
      keeps the same board: the bot renames it and its frame (`fire-12` to
      `water-07`) and links it again. Nothing moves between boards.
- [ ] A deleted frame is not remade: restore it from the board's version
      history; the next sync links it again.

## G. Seed both servers (Wed 2 Dec, after B and E; again after any id change)

`scripts/elemental/local/seed.json` is git-ignored. Start from `--help`:

```bash
pnpm exec tsx scripts/elemental/seed.ts --help
```

Fill in `real_guild_id` and `board_owner`, then one entry per server, pasting
what `setup-guild.ts` printed for it (`guild_id`, `edition`, `role_ids`,
`channel_ids`, `element_category_ids`), plus `"boards": "auto"`,
`team_create_opens_at` (for solos' `/team create`; the founder decides),
`retention_until`, and for the rehearsal server only a `schedule`, for example
`{"2026-12-03": {"opening_at": "19:00", "call_at": "19:55", "card_at": "20:30", "nudge_at": "21:00"}}`.

The real server's schedule is read from `facts.ts` (founder decisions
2026-11-30): opening Fri 4 Dec 19:00; the 19:55 call and 20:30 card every
night from Fri 4 to Thu 10 Dec (hand-in, 18:00); the 21:00 nudge from Sat 5
to Wed 9 Dec (none on the hand-in night); one Demo Day post on Sat 12 Dec at 12:00 (`--demo` moves it,
`--nudge-at` the nudge). Different dates need `--allow-date-change`.

```bash
pnpm exec tsx scripts/elemental/seed.ts --dry-run   # the plan; "rolled back, nothing changed"
pnpm exec tsx scripts/elemental/seed.ts             # "Done."
```

## H. The shared bot: bot.env and one redeploy (Wed 2 Dec, after B, C and G)

In the SHIFT bot's existing `~/passionseed/discord-bot/bot.env` on the bot
host, **change one line and add three**:

```
BOT_MODULES=shift-voice,shift-quests,elemental
ELEMENTAL_GUILD_IDS=elemental-2026:<real server id>,elemental-dryrun:<rehearsal server id>
ELEMENTAL_DATABASE_URL=postgresql://elemental_bot.<project ref>:<password>@<session pooler host>:5432/postgres
```

(`BOT_MODULES` keeps whatever it had, with `,elemental` added.) Do **not** add
`ELEMENTAL_BOT_TOKEN`: the module uses the SHIFT bot's token. Leave
`ELEMENTAL_CARD_URL`, `ELEMENTAL_STUDENT_HANDIN` unset.

For the owner Q&A posts (problem owners' group Q&A on Google Meet, posted in
team channels at 09:00 and 10 minutes before each session), also add these
two lines, with a new random secret that is **also** set as
`ELEMENTAL_QA_SECRET` in the web's Vercel environment (production). Without
them only the Q&A posts are off; the web page and the owner page still work.

```
ELEMENTAL_QA_URL=https://www.passionseed.org/api/hackathon/elemental/owner-qa/feed
ELEMENTAL_QA_SECRET=<same random value as on Vercel>
```

Optional, only after Big's go: `ELEMENTAL_QA_STUDENT_REMINDER=elemental-2026`
sends the Meet link 5 minutes before each session with the speaker's poster,
instead of the 10-minute post (see `docs/features/elemental-owner-qa.md`).
Leave it unset to keep the 10-minute post.

What protects the SHIFT bot:

- A missing or wrong `ELEMENTAL_*` value (an admin database login, a SHIFT
  server id in `ELEMENTAL_GUILD_IDS`, another bot's token) turns **only
  elemental** off with one log line; SHIFT starts as before.
- Elemental never answers, posts or registers commands in the SHIFT server.
- Its heartbeat writes `/tmp/elemental-healthy`, not the container's health
  file, so the container's health and the deploy's health gate stay SHIFT's.
- Elemental catches its own errors (every handler, timer, queue and its
  heartbeat). It installs no process-wide `unhandledRejection` handler, so
  the process crashes and restarts exactly as it did with SHIFT alone
  (`bot/src/elemental/__tests__/isolation.test.ts`).

Deploy from a **clean checkout of `main`** after the merge (never from a
branch: this is the live SHIFT bot):

```bash
git status                                  # clean
pnpm install --frozen-lockfile
bot/deploy.sh <bot host>                    # the default container, passionseed-discord-bot
ssh <bot host> docker logs --tail 40 passionseed-discord-bot
```

- [ ] The log shows `Bot starting with modules: shift-voice, shift-quests, elemental`
      and `[elemental] serving 2 guild(s); ...`, and no `[elemental] not started`.
- [ ] Register commands. This POSTs each command per server (never a PUT); it
      also re-posts the SHIFT commands to the SHIFT server, unchanged:

```bash
ssh <bot host> docker exec passionseed-discord-bot node --import tsx bot/src/index.ts --register-commands
```

- [ ] In each Elemental server, as Host: `/el totals` answers. `/el picker`
      posts the element buttons in `#start-here` (for students with no team).
- [ ] As Host, `/el welcome`: it edits the bot's own welcome in `#start-here`
      (the one posted on 22 Nov that still says to type a `/join` code) in
      place, or posts it if the bot has none there. It links `ถามทีมงาน`,
      `เวที` and `🔥 campfire` by their names in the server and says which it
      could not find (those are written as plain names). It pings nobody.
      The text is `bot/src/elemental/copy/welcome.ts`; its dates come from
      `facts.ts`. Run it again after any change to that text.
- [ ] In the SHIFT server, `/island` still works.

**Rollback**: `bot/deploy.sh <bot host> --rollback` runs the previous image.
To turn only Elemental off, take `,elemental` out of `BOT_MODULES` and
redeploy (or `--rollback`). Migrations are additive, so either is safe.

## I. Members and teams (Wed 2 Dec, Thu night, Fri 18:00, Sat 10:15)

**Automatic web team sync (Fri 4 Dec to Sat 5 Dec 10:00).** Once migration
`20261204200000_elemental_web_team_sync.sql` is applied, the bot runs the
member sync and the team import itself, on start and every 30 minutes, until
web team changes close (`ELEMENTAL.teamChangeClosesAt`), then stops
(`bot/src/elemental/webTeamSync.ts`). On top of what the scripts below do, it
takes members off an island team when they left that web team, renames a
team when its web name changed (if the island accepts the name), and gives a
new team with no element the balanced one. It never touches a member staff
moved with `/el team-move-member`, a team staff renamed with `/el team-rename`,
staff accounts, or anyone holding a staff role. Each run logs one line of
counts (`[elemental] web team sync: ...`). It does not take the Paid role
off: run `sync-members.ts` for that. Switch it off with
`ELEMENTAL_WEB_SYNC=off` and a bot restart; the scripts below still work.

**Members.** Every paid sign-up that pressed Connect Discord becomes a
member right after linking. The backfill catches those who linked before the
migration:

```bash
pnpm exec dotenv -e .env.local -- tsx scripts/elemental/sync-members.ts --dry-run
pnpm exec dotenv -e .env.local -- tsx scripts/elemental/sync-members.ts
```

(`.env.local` gives it the bot token for the Paid role step below.)

- [ ] It prints `N new, M already members`, how many paid sign-ups have no
      Discord linked yet (email sign-in, or not connected: chase them to
      press Connect Discord), and the registration ids of any conflict
      (one Discord account on two sign-ups) for `/el whois` and `/el link`.
- [ ] It also revokes: a sign-up with an island seat that is no longer paid
      (cancelled or reopened) loses the seat (`N no longer paid and taken off
      the island`), and the bot's sweep drops it from its team channel. After
      the sync is saved it takes the **Paid role** off every Discord account
      whose sign-up is no longer paid (never one that also holds a paid
      sign-up, never staff) and records each one, so it is done once:
      `Paid role: taken off N ...`. Without the bot token it removes nothing,
      says so and exits 1; a failed removal is named and tried again on the
      next run. The admin page's status change syncs the seat at once; the
      Paid role comes off on the next `sync-members.ts`.
- [ ] A relinked Discord account, or a member added after the team channel
      exists, flags the team (`reconcile_at`); the sweep sets the people of
      the channel and its voice room again within 3 minutes (the old account
      loses access to both). A change
      while the bot is making the first channel is not lost either (the
      team's `roster_version`). What SQL cannot see (someone left the server,
      or gained or lost a staff role or Paid) the bot's audit finds within 5
      minutes and flags the same way. Only students who are in the server and
      hold Paid count toward a channel's two; with fewer, it is locked to
      staff roles (or not made yet), and its voice room to nobody but the
      bot. The audit also makes a voice room that is missing (a team from
      before voice rooms, or a room someone deleted).

**Teams.** Each web team's element is the team's own pick
(`hackathon_event_teams.element`), free to change until **Fri 4 Dec 18:00**
and staff only after that (founder decision 2026-11-30). Its picker UI comes
with the post-pay journey redesign; until then, and for every team with none
at 18:00, staff set it. The dry run proposes a **balanced** assignment: each
team with no element goes, in turn, to the element with the fewest live
island teams. It writes the proposal to
`scripts/elemental/local/proposed-elements.json` and prints the command:

The import reads each member's roles in the real server with the bot token
(`DISCORD_BOT_TOKEN` from `.env.local`): anyone holding Host, Helper, Mentor,
Judge or Safety is staff and never goes on a team, even without the island's
staff flag. Without the token it refuses.

```bash
pnpm exec dotenv -e .env.local -- tsx scripts/elemental/import-teams.ts --dry-run
# review or edit the proposal, then:
pnpm exec dotenv -e .env.local -- tsx scripts/elemental/import-teams.ts --elements scripts/elemental/local/proposed-elements.json
# or one team at a time:
pnpm exec dotenv -e .env.local -- tsx scripts/elemental/import-teams.ts --element <hackathon team id>=fire
```

- [ ] One line per team: `on the island` with its element and slot, `NO
      ELEMENT` (in the proposal), `no synced member yet` (nobody on it has
      connected Discord), or `NAME REFUSED` (give `--name <id>="..."`, 3 to
      60 characters). `N hold a staff role in Discord, so not on the team`
      names nobody: check the team with `/el whois` if it looks wrong.
- [ ] The bot makes each new team's channel and its voice room within 3
      minutes (its sweep).
- [ ] Safe to run again: it adds members who connected since and never
      changes a team already on the island. Run it once more on **Sat 5 Dec
      at 10:15**, after web team changes close at 10:00. A team whose web
      element changed after it is on the island is reported; if staff agree,
      `/el team-set-element slot:<n> element:<x>` moves its plot, channel
      category and channel; the team keeps its own board, renamed (F2).
- [ ] Students with no team stay off every team: `/el unteamed`, then
      `/el team-create`.

## J. Staff fallback: /join codes

Only for someone who cannot use Connect Discord. A Host runs `/el link
user:@x registration:<id> position:1` (it also gives Paid), or issues codes:

```bash
pnpm exec tsx scripts/elemental/issue-claims.ts --dry-run
pnpm exec tsx scripts/elemental/issue-claims.ts
```

Files land in `scripts/elemental/local/`; codes never print in the terminal.
A student who already connected on the web is a member, so a code for them
says "already claimed".

## K. Rehearsal (Thu 3 Dec 19:00)

- [ ] Rehearsal server seeded with the Thu schedule (section G); as Host in
      the rehearsal server, `/el test-codes n:40`. Rehearsal codes work only
      there (`/join` is how the rehearsal server's people get in: it has no
      sign-ups).
- [ ] Run [the checklist](elemental-dry-run.md) with 30+ people.
- [ ] After: `/el dryrun-cleanup confirm:elemental-dryrun` in the rehearsal
      server. It touches no `elemental-2026` row, and deletes only team
      channels and voice rooms the bot itself made for that team (its
      creation record for each); any
      other stored channel is skipped and counted (`ไม่ลบ N ห้อง`): check
      those by hand.

## L. Event nights (Fri 4 to Thu 10 Dec, and Demo Day Sat 12 Dec)

| Time | Post |
|---|---|
| Fri 4 19:00 | Opening post in news: the island, "connect Discord on your seat page", teams from the web already have a plot, solos pick an element and `/team create` |
| 19:55, Fri 4 to Thu 10 | News: the campfire call with the voice link. Campfire chat: the island and the legend. Not sent if more than an hour late |
| 20:30, Fri 4 to Thu 10 | The pixel card in news (or that day's `/el card-override`), totals in the caption; with `ELEMENTAL_NEWS_DIGEST` on, the caption is the digest and the bell posts nothing ([news digest](../hackathon/elemental-news-digest.md)) |
| 21:00, Sat 5 to Wed 9 | One line in each live team's own channel that has no check-in that day (a `/checkin`, a tester entry or a finished lesson count). No DM, no mention. Teams that checked in get nothing |
| Fri 11 | Nothing (judges review) |
| Sat 12 12:00 | The Demo Day post in news: the final card, how many times the island tested with real people (tester entries), invited teams see you at CSII 13:00 to 17:00 |
| post time + 15 min | If a post is still unsent: one note in the staff channel pinging Host |

**Database watchdog (from Sat 5 Dec).** Once a minute the bot reads the
database's numbers (`elemental_bot_db_health`, migration
`20261205090000_elemental_bot_db_health.sql`; `bot/src/elemental/dbWatch.ts`)
and posts to the staff channel (the mirror channel, else #reports, in the
real server only) when one of these holds for 3 minutes: the database doesn't
answer, a read takes over 3 s, connections reach 85% of the limit, 3 or more
queries run over 30 s, or whiteboard saves average over 2 s across the last
5 minutes. It posts again only for a new kind of problem, once when all is
clear for 3 minutes, and once when Postgres restarts. The ⚠️ problem notes
tag the Host role (when it is set); the all-clear and the restart note don't.
Numbers only. Before the migration is pushed it still reports "not answering" and
"slow". Switch it off with `ELEMENTAL_DB_WATCH=off` and a bot restart.

**Daily usage report (22:00).** Every night at 22:00 Bangkok time the bot posts
one chart to the same staff channel: board saves per 10 minutes on this
edition's Elemental boards (element boards and team boards) over the 24 hours
ending at that 22:00 (22:00 the day before to 22:00 today, with a dashed line at
midnight), with a caption giving the saves, how many people saved on how many
boards, the busiest 10 minutes, and how many ⚠️ watchdog notes the bot posted in
those 24 hours (counted in memory, so after a restart it says since when). No
pings, numbers only. It reads `elemental_bot_usage_window` (migration
`20261205180000_elemental_bot_usage_day.sql`; `bot/src/elemental/usageReport.ts`)
and posts nothing until that migration is pushed. A restart never re-posts a
day; a timer that wakes more than 2 hours late skips that night. It runs to `ELEMENTAL_USAGE_REPORT_UNTIL` (YYYY-MM-DD), else the last day
of the schedule, else Sat 12 Dec. Switch it off with `ELEMENTAL_USAGE_REPORT=off`
and a bot restart.

**Board evidence sync (from 6 Dec, every 10 minutes).** The island's trees grow
with the evidence on each team's board, not with `/tester` entries (founder
decision 2026-12-06): a tree's stage is how many of the board's 7 columns
(map, target, interview, problem, idea, test, pitch) hold a written note, under
the same rule the mentors' evidence view uses (`lib/elemental/board/evidence.ts`;
a `/tester` entry also fills the test column). Every 10 minutes, and once right
before the nightly card, the bot reads the boards a page at a time
(`elemental_bot_evidence_inputs`), works out each team's columns and writes the
changes (`elemental_bot_evidence_set`; migration
`20261206210000_elemental_board_evidence.sql`, `bot/src/elemental/evidenceSync.ts`).
One log line per run: `evidence sync <edition>: N teams, N changed, N written,
N with all 7 columns`. Push the migration, then deploy the bot: until the bot's
first run every tree reads stage 0, and before the migration the sync logs a
code and changes nothing. The judges' `/el export` reads the new
`elemental_bot_island_evidence`, so it also needs the migration. Switch the sync
off with `ELEMENTAL_EVIDENCE_SYNC=off` and a bot restart: the trees then keep
the last stages written.

## M. 19:30 every night: pre-flight and fallbacks

- [ ] `ssh <bot host> docker ps`: `passionseed-discord-bot (healthy)`; `docker
      logs --tail 20` has no `[elemental]` errors.
- [ ] In the real server, `/el totals` answers within a few seconds.
- [ ] The staff channel has no unread "unsent after 15 minutes" note and no 403 alert.

| Symptom | Who | What |
|---|---|---|
| Bot silent in Elemental, SHIFT fine | founder | `docker logs` for `[elemental] not started` (a config line) or heartbeat failures (`/tmp/elemental-healthy` stops moving: the database). Fix `bot.env` and redeploy; SHIFT is unaffected either way |
| Student connected on the web but cannot see channels | Host | They have no Paid role: check the web's `ELEMENTAL_DISCORD_ROLE_ID` is the server's Paid role and the bot role is above it; `/el link user:@x registration:<id> position:1` repairs it |
| Student connected but `/team` or the picker says to connect first | Host | The member sync did not run: `sync-members.ts`, or `/el link` |
| Team missing from the island | Host | `import-teams.ts --dry-run` says why (no element, nobody connected, name) |
| Card missing at 20:30 | Host | `/el post-now kind:card`; a hand-drawn image: `/el card-override image: day:` |
| Nudge missing at 21:00, or a staff note about it | Host | `/el post-now kind:nudge` (it nudges only teams still without a check-in and says how many) |
| Demo Day post missing at 12:00 on Sat 12 | Host | `/el post-now kind:demo` |
| Legend or campfire picture missing at 19:55 | Host | `/el post-now kind:legend` or `kind:call` |
| Notes not on the canvas | Helper | Entries still count. `/el resync` |
| Student cannot open the team board | Helper | They must sign in to passionseed.org with Discord; access follows within 5 minutes. A team under 2 students only views |
| Team channel not created | Host | The sweep retries every 3 minutes. Check Manage Channels, Manage Roles and that the category is not full |
| Staff role given to a student on a team | Host | Staff can never be on a team; take the role off, or archive and remake the team |
| `/report` not reaching `#reports` | Safety | The pinned fallback; check `channels.reports` and the bot's View/Send there |
| Safety concern in a team channel | Safety | Act in `#reports`; the bot never DMs and never shows contacts. `/el whois`, then the admin page |

## N. After the event

- [ ] Take `,elemental` out of `BOT_MODULES` and redeploy when the founder decides.
- [ ] After `retention_until`: `select public.elemental_purge_edition('elemental-2026', 'purge elemental-2026');`
      (service role only). It refuses before the retention date.

## Calls only the founder can make

Decided by Big on 2026-11-30 (in the code now):

- A team's element is free to change until the import on Fri 4 Dec 18:00,
  then staff only.
- The nightly call and card run every night through hand-in (Thu 10 Dec,
  18:00), then one Demo Day post on Sat 12 Dec. The 21:00 nudge stops a night
  earlier, on Wed 9 Dec.
- Teams with no element at Fri 18:00 get one from staff, balancing team
  counts across elements (`import-teams.ts --dry-run` proposes it).

Still open:

- `team_create_opens_at` for solos.
- `retention_until` and the purge date.
- The Demo Day post time (12:00 by default, an agent's pick, before the
  13:00 start) and whether the opening night also gets the 21:00 nudge (not by
  default).
- The `[TH-REVIEW]` lines the three-model review did not settle (listed in
  the PR).

