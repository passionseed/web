# Elemental island: Wed 2 Dec, step by step

The exact sequence for runbook sections B to I
([`elemental-island.md`](elemental-island.md)) on Wed 2 Dec 2026, after
PR #456 is green. Each step says **who** runs it and the **words Big says
first**. An agent never starts a step whose words Big has not said in that
thread; read-only checks and dry runs need no words.

Big's part is small: section D on Tue (the bot's permissions), five go
phrases on Wed, pasting one admin database URL once, and five minutes in
Discord at the end.

| # | Step | Who | Big says first | Section |
|---|---|---|---|---|
| 0 | Pre-checks, all read-only | agent | nothing | D, E |
| 1 | Merge PR #456 | agent | **"go merge 456"** | B |
| 2 | Discord roles, channels, categories in both servers | agent | **"go discord"** | E |
| 3 | Migrations, bot login, seed and boards, member backfill | agent; Big pastes the URL | **"go prod db"** | B, C, F, G, I |
| 4 | Web release, `bot.env`, one bot redeploy, commands | agent | **"go release"** | H |
| 5 | Check in Discord, post the picker | Big or a Host | nothing | H |
| 6 | Team import dry run (proposal only; the real import is Fri 18:00) | agent | nothing | I |

Stop at the first check that fails, say what failed, and wait. Log every
outward step (merge, migration, Discord change, deploy) as a comment on the
Elemental island Linear issue right away, with the time and the output
summary (never a secret). Steps 1 to 4 are each safe to retry.

Variables the agent fills in once (ids are not secrets; never print the two
secret files):

```bash
REAL=<real Elemental server id>            # the web's ELEMENTAL_DISCORD_GUILD_ID
DRY=<rehearsal server id>
PAID=<the web's ELEMENTAL_DISCORD_ROLE_ID> # Paid in the real server
OPS=~/dev/passionseed/web-worktrees/elemental-ops   # a clean checkout of main
export ELEMENTAL_GUILD_IDS="elemental-2026:$REAL,elemental-dryrun:$DRY"   # setup-guild.ts takes only these, each as its edition
```

## 0. Pre-checks (agent, any time Wed morning, no words needed)

```bash
gh pr view 456 --json state,isDraft,mergeable,statusCheckRollup   # every check green, mergeable
ssh csii docker ps --filter name=passionseed-discord-bot          # Up ... (healthy)
cd <a worktree of the PR branch>
pnpm exec dotenv -e .env.local -- tsx scripts/elemental/setup-guild.ts --guild "$DRY" --edition elemental-dryrun
pnpm exec dotenv -e .env.local -- tsx scripts/elemental/setup-guild.ts --guild "$REAL" --edition elemental-2026 --paid-role "$PAID"
```

- The two dry runs print `plan` lines and **no `refused:`**. A `refused: The
  bot's role is missing: ...` line (permission integer `2252188813478992`) or
  a `warning:` about the bot's role below Paid is Big's section D: send Big
  the exact line and wait. While a permission is missing, `--apply` changes
  nothing.
- `Could not read the server` means the bot is not in that server (section D).

## 1. Merge (agent, after "go merge 456")

```bash
gh pr merge 456 --squash
gh run list --branch main --limit 3        # wait for CI on the merge commit: success
SHA=$(git ls-remote origin refs/heads/main | cut -f1)
git -C ~/dev/passionseed/web fetch origin && git -C ~/dev/passionseed/web pull --ff-only   # stays on main, no changes
git -C ~/dev/passionseed/web worktree add --detach "$OPS" "$SHA"
cd "$OPS" && scripts/worktree.sh setup
```

Merging changes nothing live: staging (CSII) picks it up; production web and
the bot change only in step 4.

## 2. Discord setup (agent, after "go discord")

In `$OPS`, rehearsal server first:

```bash
pnpm exec dotenv -e .env.local -- tsx scripts/elemental/setup-guild.ts --guild "$DRY" --edition elemental-dryrun --apply
pnpm exec dotenv -e .env.local -- tsx scripts/elemental/setup-guild.ts --guild "$DRY" --edition elemental-dryrun   # plans nothing
pnpm exec dotenv -e .env.local -- tsx scripts/elemental/setup-guild.ts --guild "$REAL" --edition elemental-2026 --paid-role "$PAID" --apply
pnpm exec dotenv -e .env.local -- tsx scripts/elemental/setup-guild.ts --guild "$REAL" --edition elemental-2026 --paid-role "$PAID"         # plans nothing
```

- Each `--apply` ends with `Done. For seed.json:` and a JSON block. Keep both
  blocks for step 3. `role_ids.paid` of the real server must be `$PAID`, and
  `channel_ids.mentor_rooms` lists the six mentor voice rooms in order
  (`mentor-1` first, the owner page's "ห้อง Discord ที่ 1").
- It refuses the SHIFT server by itself; it posts nothing and messages no one.
- Undo, if ever needed: the script only adds; delete the roles, channels and
  categories it made by hand in Server Settings.

## 3. Production database (agent, after "go prod db"; Big pastes one URL)

**3a. The admin URL.** The agent opens a secret card (T3 `request_secret`,
`delivery: "file"`), label "Supabase admin DB URL (Connect, Session pooler,
user postgres)". Big pastes it. The agent keeps only the file path:

```bash
ADMIN_FILE=<path the card returned>
admin() { ELEMENTAL_ADMIN_DATABASE_URL="$(cat "$ADMIN_FILE")" "$@"; }
```

**3b. Migrations (section B).** In the main checkout, which is linked to
production:

```bash
cd ~/dev/passionseed/web && git status          # clean, on main, at $SHA
supabase db push --dry-run                      # exactly the five 20261201230*_elemental_*.sql files
supabase db push
```

Anything else in the dry run: stop. One known exception: main's own
migrations `20261201200000` to `20261201200300` (#479, #480, #489, #490, each
marked "needs db push"), `20261201205000` (#451) and `20261201220000` (#496) if
nobody has pushed them yet. Ask Big whether they go
first, alone, or in this same push; never push them unasked. All five
Elemental files are additive and idempotent.

**3c. The bot's login (section C).** In `$OPS`; the password is made into a
file and never shown:

```bash
umask 077 && mkdir -p ~/.elemental-ops && openssl rand -hex 32 > ~/.elemental-ops/bot-pw
admin pnpm exec tsx scripts/elemental/set-role-password.ts --check       # "LOGIN off"
# A subshell export, so the password is never a command-line argument:
( export ELEMENTAL_BOT_PASSWORD="$(cat ~/.elemental-ops/bot-pw)"
  admin pnpm exec tsx scripts/elemental/set-role-password.ts
  admin pnpm exec tsx scripts/elemental/set-role-password.ts --check )   # "Check passed."
# The bot.env line, built from the pooler URL without printing it:
node -e '
const fs = require("fs");
const u = new URL(fs.readFileSync(process.argv[1], "utf8").trim());
if (!u.hostname.endsWith("pooler.supabase.com")) { console.error("Paste the Session pooler URL, not Direct."); process.exit(1); }
const ref = u.username.split(".")[1];
if (!ref) { console.error("No project ref in the pooler user name."); process.exit(1); }
u.username = `elemental_bot.${ref}`;
u.password = fs.readFileSync(process.argv[2], "utf8").trim();
u.port = "5432"; u.pathname = "/postgres"; u.search = "";
fs.writeFileSync(process.argv[3], `ELEMENTAL_DATABASE_URL=${u}\n`, { mode: 0o600 });
console.log("bot.env line written");' "$ADMIN_FILE" ~/.elemental-ops/bot-pw ~/.elemental-ops/bot-db-line
```

The check must say `exposure outside elemental_bot_*: none`. Its `warning:`
list (definer functions anon can execute too, through PUBLIC) is expected and
does not block; send Big the count, revoke nothing.

**3d. Seed both servers and make the boards (sections F, G).** Write
`$OPS/scripts/elemental/local/seed.json` (git-ignored) from step 2's two
blocks:

```json
{
  "real_guild_id": "<REAL>",
  "board_owner": "<the staff account's sign-in email or user id>",
  "guilds": [
    { "...": "the real server's block from step 2",
      "boards": "auto", "team_create_opens_at": null, "retention_until": "2027-03-31T00:00:00+07:00" },
    { "...": "the rehearsal server's block from step 2",
      "boards": "auto", "team_create_opens_at": "2026-12-03T19:30:00+07:00",
      "schedule": { "2026-12-03": { "opening_at": "19:00", "call_at": "19:55", "card_at": "20:30", "nudge_at": "21:00" } } }
  ]
}
```

`team_create_opens_at` (when solos may `/team create`) and `retention_until`
are Big's calls (runbook, last section); `null` keeps `/team create` closed.

```bash
admin pnpm exec tsx scripts/elemental/seed.ts --dry-run   # "Dry run: rolled back, nothing changed."
admin pnpm exec tsx scripts/elemental/seed.ts             # "Done."; boards: water 1, ... (5 added) per server
admin pnpm exec tsx scripts/elemental/seed.ts --dry-run   # settings unchanged, 0 added
```

The real server's schedule printed must be `2026-12-04, ..., 2026-12-10,
2026-12-12`.

**3e. Member backfill (section I).**

```bash
admin pnpm exec dotenv -e .env.local -- tsx scripts/elemental/sync-members.ts --dry-run
admin pnpm exec dotenv -e .env.local -- tsx scripts/elemental/sync-members.ts     # "N new, M already members", "Paid role: ..."; send Big the counts
```

## 4. Release (agent, after "go release")

**4a. The web** ([deployment runbook](../operations/DEPLOYMENT_SETUP.md),
"Release"), once staging shows `$SHA`:

```bash
cd ~/dev/passionseed/web
ops/csii-web/vercel-release.sh --check "$SHA"
ops/csii-web/vercel-release.sh "$SHA"
curl -sI https://passionseed.org/hackathon/island | head -1             # 200
curl -sI https://passionseed.org/hackathon/island/learn | head -1       # 404 (lessons off)
```

**4b. `bot.env` on `csii`** (section H). One backup, then one changed line
and three added, each only if missing. Never `cat` the file:

```bash
ssh csii 'cd ~/passionseed/discord-bot && cp bot.env bot.env.bak-20261202 &&
  (grep -q "^BOT_MODULES=.*elemental" bot.env || sed -i "s/^BOT_MODULES=\(.*\)$/BOT_MODULES=\1,elemental/" bot.env) &&
  grep "^BOT_MODULES=" bot.env'                       # ...,elemental
ssh csii 'grep -q "^ELEMENTAL_GUILD_IDS=" ~/passionseed/discord-bot/bot.env' ||
  printf 'ELEMENTAL_GUILD_IDS=elemental-2026:%s,elemental-dryrun:%s\n' "$REAL" "$DRY" | ssh csii 'cat >> ~/passionseed/discord-bot/bot.env'
ssh csii 'grep -q "^ELEMENTAL_DATABASE_URL=" ~/passionseed/discord-bot/bot.env' ||
  ssh csii 'cat >> ~/passionseed/discord-bot/bot.env' < ~/.elemental-ops/bot-db-line
ssh csii 'grep -c "^ELEMENTAL_" ~/passionseed/discord-bot/bot.env'   # 2
```

No `ELEMENTAL_BOT_TOKEN`, `ELEMENTAL_CARD_URL`, `ELEMENTAL_STUDENT_HANDIN` or
`ELEMENTAL_LESSONS`.

**4c. One redeploy and the commands.** From `$OPS` (clean, at `$SHA`):

```bash
cd "$OPS" && git status --short                        # nothing
bot/deploy.sh csii
ssh csii docker logs --tail 40 passionseed-discord-bot
ssh csii docker exec passionseed-discord-bot node --import tsx bot/src/index.ts --register-commands
```

The log must show `Bot starting with modules: shift-voice, shift-quests,
elemental` (whatever modules it had, plus elemental) and `[elemental] serving
2 guild(s)`, and no `[elemental] not started` or `failed to start`.

**Rollback** (if SHIFT misbehaves): `bot/deploy.sh csii --rollback`, then
`ssh csii 'cd ~/passionseed/discord-bot && cp bot.env.bak-20261202 bot.env'`
before the next deploy. The web and the migrations can stay: both work with
Elemental off.

## 5. In Discord (Big or a Host, about 5 minutes)

- In each Elemental server: `/el totals` answers. Then `/el picker` (it posts
  the element buttons in `#start-here`; this is a post students see).
- In the SHIFT server: `/island` still works.
- Staff can see `/el` (Host, Helper, Mentor, Safety); a student account
  cannot.

## 6. Teams (agent, no words needed: a dry run only)

```bash
admin pnpm exec dotenv -e .env.local -- tsx scripts/elemental/import-teams.ts --dry-run   # reads Discord roles with the bot token
```

It lists every team and, for teams with no element, a balanced proposal in
`scripts/elemental/local/proposed-elements.json`. Send Big the counts, not
the file. **Do not import on Wed**: teams may still pick their element until
Fri 4 Dec 18:00.

## After Wed

| When | Who | Big says first | What |
|---|---|---|---|
| Thu 3 Dec 19:00 | Host + 30 people | nothing | Rehearsal ([checklist](elemental-dry-run.md)), `/el dryrun-cleanup` after |
| Thu 3 Dec night | agent | nothing | `sync-members.ts --dry-run`, `import-teams.ts --dry-run`; send Big the proposal counts |
| Fri 4 Dec 18:00 | agent | **"go import"** | `sync-members.ts`; `import-teams.ts --dry-run`; `import-teams.ts --elements scripts/elemental/local/proposed-elements.json`; every team `on the island`; channels appear within 3 minutes |
| Sat 5 Dec 10:15 | agent | covered by Fri's "go import" | The same two scripts once more (they only add): web team changes closed at 10:00 |

When all of this is done, delete `~/.elemental-ops/` and the admin URL file,
and remove `$OPS` with `git worktree remove`.
