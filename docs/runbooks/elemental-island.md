# Elemental hackathon: runbook

How to set up, rehearse and run the Elemental island for the Elemental
hackathon (opening Fri 4 Dec 2026 19:00, Demo Day Sat 12 Dec; dates in
`components/hackathon/poster/elemental/facts.ts`) on Discord and
passionseed.org. Do the steps in order and tick each box. Every step says
what to run and what you should see.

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
- **Hand-in** is on the web (by Thu 10 Dec 23:00). The bot's `/handin` is not
  registered (`ELEMENTAL_STUDENT_HANDIN` unset). **Lessons**
  (`/hackathon/island/learn`) are off (`ELEMENTAL_LESSONS` unset).
  **Healing** stays off. The **web card** is not built; the nightly card is
  the pixel card (`ELEMENTAL_CARD_URL` unset).

**Never paste a secret on a command line**: it stays in your shell history.
Read it into a variable instead, which prints nothing:

```bash
read -rs NAME && export NAME     # paste, press Enter
```

## Timeline

| When | Who | What | Section |
|---|---|---|---|
| Tue 1 Dec | founder | Review the PR on its preview; Discord roles, channels and boards (no code needed) | E, F |
| **Wed 2 Dec, only after the founder says go** | founder | Merge the PR; `supabase db push` the five migrations; the bot's database password | B, C |
| Wed 2 Dec | founder | Seed both servers; `bot.env` lines; one redeploy of the SHIFT bot from `main`; register commands | G, H |
| Wed 2 Dec | founder | Backfill members, then import teams (dry run first) | I |
| Thu 3 Dec 19:00 | Host + 30 people | Rehearsal in the rehearsal server, [checklist](elemental-dry-run.md), then `/el dryrun-cleanup` | K |
| Thu 3 Dec night | founder | Fix list; teams with no element get one from staff; import again | I |
| **Fri 4 Dec 18:00** | founder | Last `sync-members.ts` and `import-teams.ts` run | I |
| Fri 4 Dec 19:00 | bot | Opening post in news | L |
| Fri 4 to Sat 12 Dec, 19:30 | Host | Pre-flight and fallbacks, every night | M |
| Fri 4 to Sat 12 Dec, 19:55 and 20:30 | bot | Campfire call with the legend; the nightly card | L |
| After `retention_until` | founder | Purge | N |

## Founder's hands-on list

Everything here needs a person with the account or the secret. Everything
else is in the code.

1. **Discord: the existing bot in the Elemental server** (section D). It is
   already there (the web adds students with it). Give it the permissions in
   section D and drag its role above Paid and the five element roles, in the
   real server and the rehearsal server (invite it to the rehearsal server
   with the same application).
2. **Roles and channels** in both servers (section E). The **Paid** role id
   in `seed.json` must be the same id as the web's
   `ELEMENTAL_DISCORD_ROLE_ID`.
3. **Element boards** on passionseed.org (section F), at least one per
   element per server.
4. **`scripts/elemental/local/seed.json`** with the ids from 2 and 3
   (section G), then `seed.ts`.
5. **Migrations**, Wed 2 Dec, only after you say go: `supabase db push`
   (section B).
6. **The `elemental_bot` database password** (section C) and its URL.
7. **`bot.env` on the bot host**: three lines added, one line changed
   (section H). No new token: the SHIFT bot's token is reused.
8. **One redeploy** of the SHIFT bot container from `main`, then register
   commands (section H).
9. **Backfill and import** (section I): `sync-members.ts`, then
   `import-teams.ts`, with an element for every team that has none.
10. **Thai review**: every `[TH-REVIEW]` line students see (listed in the PR).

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
(`20261130130000`). CI's `elemental-sql` job checks the order.

- `20261201100000_elemental_core.sql`
- `20261201100100_elemental_testers_canvas.sql` (`handin_due_at` Thu 10 Dec 23:00)
- `20261201100200_elemental_lessons.sql`
- `20261201100300_elemental_team_element.sql` (a nullable `element` on `hackathon_event_teams`)
- `20261201100400_elemental_registration_bridge.sql` (member sync and team import)

If `main` gains a later migration before the merge, rename these to sort
after it (CI fails until you do).

- [ ] The PR is green (including `elemental-sql` and `elemental-int`) and merged.
- [ ] From a **clean checkout of `main`** linked to production:

```bash
git status                       # nothing to commit
supabase db push --dry-run       # must list exactly the five files above
supabase db push
```

Anything else listed: stop. The web works the same before and after: the
member sync after a Discord link is best effort and only logs until these
exist.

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
      function counts are equal.
- [ ] The URL for `bot.env`:
      `postgresql://elemental_bot.<project ref>:<password>@<session pooler host>:5432/postgres`.

The module keeps its own least-privilege login (it never uses the SHIFT
roles), so a bug in it can only call `elemental_bot_*` functions.

## D. The bot in both Elemental servers

The SHIFT bot's application is already in the real Elemental server. Invite
it to the **rehearsal** server too (OAuth2 URL generator, scopes `bot` and
`applications.commands`). No privileged intent is needed. In **both**
servers it needs these permissions (integer `2252111467367504`):

| Bot permission (server-wide) | Why |
|---|---|
| Manage Roles | Paid and element roles; channel overwrites on team channels |
| Manage Channels | Create, rename, move, lock and (rehearsal) delete team channels |
| View Channels, Send Messages, Read Message History | Posts, invites, the picker; re-reading pins and card-override images |
| Embed Links, Attach Files | `/report` embeds; the island, card and legend file |
| Create Public Threads, Send Messages in Threads | One `/tester` mirror thread per element in the staff channel |
| Pin Messages | The team welcome and the canvas link pins |
| Add Reactions, Use Application Commands | A channel overwrite may only grant what the bot holds |

None of this changes anything in the SHIFT server.

## E. Both servers: roles, channels, categories

Do this in the **real** server and again in the **rehearsal** server. Turn
on Developer Mode (User Settings > Advanced) to copy ids.

**Roles.** Drag the bot's role **above Paid and the five element roles**.

| Role | Who | Sees |
|---|---|---|
| Host | the founder and event leads | Everything; every `/el` tool |
| Helper | Helpers | Team channels, the staff mirror channel |
| Mentor | Mentors | Team channels, the staff mirror channel |
| Judge | Judges | Neither team channels nor the mirror |
| Safety | Safety staff | `#reports`; `/el whois` |
| Paid | Given by the web's Connect Discord (real server); by `/join` (rehearsal, staff fallback) | The event channels |
| Water, Earth, Air, Fire, Aether | Given by the picker | Nothing extra; a label |

**The real server's Paid role must be the web's `ELEMENTAL_DISCORD_ROLE_ID`**
(and `seed.json`'s `role_ids.paid`). Otherwise students connect on the web,
get one role, and the bot checks another.

**Channels** (keys are what `seed.json` calls them):

| Key | Channel | Who sees it | The bot needs there |
|---|---|---|---|
| `start_here` | `#start-here` | @everyone | Send (picker) |
| `news` | `#news` | Paid and staff; only staff and the bot post | View, Send, Attach Files |
| `campfire` | the campfire **voice** channel | Paid and staff | View, Send, Attach Files |
| `mirror` | `#staff-testers` | **Host, Helper, Mentor only** | View, Send, Create Public Threads, Send in Threads, Read History, Attach Files |
| `reports` | `#reports` | **Safety and Host only** | View, Send, Embed Links |

**Categories.** One private category per element (deny @everyone View). The
bot makes `fire-07`-style channels in them. A category holds 50 channels.

- [ ] Server Settings > Integrations > the bot: show `/el` to Helper, Mentor
      and Safety.

## F. Element boards (passionseed.org)

At most 15 teams per board; boards per element = expected teams in that
element / 15, rounded up, at least 1.

- [ ] Signed in as the staff account that will own them: "Elemental Water 1",
      and so on, at least one per element for the real server, and a
      separate set for the rehearsal server.
- [ ] Each board: Share, link access "edit". Copy the board id into `seed.json`.

## G. Seed both servers (Wed 2 Dec, after B; again after any id change)

`scripts/elemental/local/seed.json` is git-ignored. Start from `--help`:

```bash
pnpm exec tsx scripts/elemental/seed.ts --help
```

Fill in `real_guild_id`, then one entry per server: `guild_id`, `edition`,
`role_ids` (`paid` = the web's `ELEMENTAL_DISCORD_ROLE_ID` for the real
server), `channel_ids`, `element_category_ids`, `boards`,
`team_create_opens_at` (for solos' `/team create`; the founder decides),
`retention_until`, and for the rehearsal server only a `schedule`:
`{"2026-12-03": {"opening_at": "19:00", "call_at": "19:55", "card_at": "20:30"}}`.

The real server's schedule is read from `facts.ts`: opening Fri 4 Dec 19:00,
then the 19:55 call and 20:30 card every night from 4 to 12 Dec (Demo Day).
To skip nights (for example after hand-in), pass `--days 2026-12-04..2026-12-10
--allow-date-change`.

```bash
read -rs ELEMENTAL_ADMIN_DATABASE_URL && export ELEMENTAL_ADMIN_DATABASE_URL
pnpm exec tsx scripts/elemental/seed.ts --dry-run   # the plan; "rolled back, nothing changed"
pnpm exec tsx scripts/elemental/seed.ts             # "Done."
```

## H. The shared bot: bot.env and one redeploy (Wed 2 Dec, after B, C and G)

In the SHIFT bot's existing `~/passionseed/discord-bot/bot.env` on the bot
host, **change one line and add three**:

```
BOT_MODULES=shift-voice,shift-quests,elemental
ELEMENTAL_GUILD_IDS=<real server id>,<rehearsal server id>
ELEMENTAL_DATABASE_URL=postgresql://elemental_bot.<project ref>:<password>@<session pooler host>:5432/postgres
```

(`BOT_MODULES` keeps whatever it had, with `,elemental` added.) Do **not** add
`ELEMENTAL_BOT_TOKEN`: the module uses the SHIFT bot's token. Leave
`ELEMENTAL_CARD_URL`, `ELEMENTAL_STUDENT_HANDIN` unset.

What protects the SHIFT bot:

- A missing or wrong `ELEMENTAL_*` value (an admin database login, a SHIFT
  server id in `ELEMENTAL_GUILD_IDS`, another bot's token) turns **only
  elemental** off with one log line; SHIFT starts as before.
- Elemental never answers, posts or registers commands in the SHIFT server.
- Its heartbeat writes `/tmp/elemental-healthy`, not the container's health
  file, so the container's health and the deploy's health gate stay SHIFT's.
- With elemental on, an unhandled promise rejection anywhere in the process is
  logged and the bot keeps running (before, Node would exit and Docker would
  restart it).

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
- [ ] In the SHIFT server, `/island` still works.

**Rollback**: `bot/deploy.sh <bot host> --rollback` runs the previous image.
To turn only Elemental off, take `,elemental` out of `BOT_MODULES` and
redeploy (or `--rollback`). Migrations are additive, so either is safe.

## I. Members and teams (Wed 2 Dec, again Thu night and Fri 18:00)

**Members.** Every paid sign-up that pressed Connect Discord becomes a
member right after linking. The backfill catches those who linked before the
migration:

```bash
read -rs ELEMENTAL_ADMIN_DATABASE_URL && export ELEMENTAL_ADMIN_DATABASE_URL
pnpm exec tsx scripts/elemental/sync-members.ts --dry-run
pnpm exec tsx scripts/elemental/sync-members.ts
```

- [ ] It prints `N new, M already members`, how many paid sign-ups have no
      Discord linked yet (email sign-in, or not connected: chase them to
      press Connect Discord), and the registration ids of any conflict
      (one Discord account on two sign-ups) for `/el whois` and `/el link`.

**Teams.** Each web team's element is the team's own soft preference
(`hackathon_event_teams.element`); a member can change it at any time. Its
picker UI comes with the post-pay journey redesign, so until then staff set
it:

```bash
pnpm exec tsx scripts/elemental/import-teams.ts --dry-run
# every team the dry run lists as "NO ELEMENT" gets one from staff:
pnpm exec tsx scripts/elemental/import-teams.ts --element <hackathon team id>=fire --element <id>=water
# or a file {"<hackathon team id>": "fire", ...}:
pnpm exec tsx scripts/elemental/import-teams.ts --elements elements.json
```

- [ ] One line per team: `on the island` with its element and slot, `NO
      ELEMENT` (assign one), `no synced member yet` (nobody on it has
      connected Discord), or `NAME REFUSED` (give `--name <id>="..."`, 3 to
      60 characters).
- [ ] The bot makes each new team's channel within 3 minutes (its sweep).
- [ ] Safe to run again: it adds members who connected since and never
      changes a team already on the island. A team whose web element changed
      after it is on the island is reported; if staff agree, `/el
      team-set-element slot:<n> element:<x>` moves its plot, channel category
      and canvas board (the team must link a canvas on the new board).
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
      server. It touches no `elemental-2026` row.

## L. Event nights (Fri 4 to Sat 12 Dec)

| Time | Post |
|---|---|
| Fri 4 19:00 | Opening post in news: the island, "connect Discord on your seat page", teams from the web already have a plot, solos pick an element and `/team create` |
| 19:55 nightly | News: the campfire call with the voice link. Campfire chat: the island and the legend. Not sent if more than an hour late |
| 20:30 nightly | The pixel card in news (or that day's `/el card-override`), totals in the caption |
| post time + 15 min | If a post is still unsent: one note in the staff channel pinging Host |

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
| Legend or campfire picture missing at 19:55 | Host | `/el post-now kind:legend` or `kind:call` |
| Notes not on the canvas | Helper | Entries still count. `/el resync` |
| Team channel not created | Host | The sweep retries every 3 minutes. Check Manage Channels, Manage Roles and that the category is not full |
| Staff role given to a student on a team | Host | Staff can never be on a team; take the role off, or archive and remake the team |
| `/report` not reaching `#reports` | Safety | The pinned fallback; check `channels.reports` and the bot's View/Send there |
| Safety concern in a team channel | Safety | Act in `#reports`; the bot never DMs and never shows contacts. `/el whois`, then the admin page |

## N. After the event

- [ ] Take `,elemental` out of `BOT_MODULES` and redeploy when the founder decides.
- [ ] After `retention_until`: `select public.elemental_purge_edition('elemental-2026', 'purge elemental-2026');`
      (service role only). It refuses before the retention date.

## Calls only the founder can make

- Whether a team's element stays free to change after the opening. The web
  allows a change any time; on the island a change after the import is
  applied only by staff with `/el team-set-element` (it moves the plot, the
  channel's category and the canvas board, so the team relinks its canvas).
  The smallest rule would be "free to change until the import on Fri 4 Dec
  18:00, then staff only".
- The element for every team with none by Fri 18:00.
- `team_create_opens_at` for solos.
- Whether the nightly call and card run every night to 12 Dec or stop after
  hand-in (section G).
- How many boards per element.
- `retention_until` and the purge date.
- Every student-facing `[TH-REVIEW]` line (listed in the PR).
