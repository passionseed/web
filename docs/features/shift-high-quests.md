# SHIFT High quests (Discord)

A quest bot for the SHIFT High alumni community in the SHIFT Discord server.
Students choose or propose quests, keep a private progress journal, ask for
help in group channels, submit work for human review, and can earn
Passioncoin under published rules. The founder's spec is
`mentor/packs/shift-high-discord-quest-spec.md` (outside this repo); this
page describes what was built from it.

**Status (2026-11-11):** built and tested locally, not deployed. The
migrations are not applied to production. Coins, redemption, public sharing
and reminders all start switched off and refuse to switch on until an admin
publishes the rules they depend on.

## What people can do

| Who | Commands |
|---|---|
| Student (holds a pilot Discord role) | `/start`, `/island` (tap, milestone, quest board, stuck, rest, open work, name sign), `/project new\|list\|invite\|view\|ownership\|leave`, `/squad new\|invite\|withdraw\|view` (students only; answers "not open yet" while the `squads` switch is off), `/work start\|end`, `/help`, `/celebrate`, `/inbox`, `/coins`, `/rewards`, `/settings`, `/data` |
| Reviewer | `/review queue\|help\|awards` |
| Fulfillment operator | `/fulfill` |
| Admin | `/admin status\|feature\|channel\|student-role\|terms\|role\|rule\|template-rule\|templates\|template\|catalog\|ledger\|report\|data\|season\|recognize` |

`/quest` and `/progress` are no longer registered (the register step deletes
them); their handlers stay behind the `/island` buttons. `/admin season` takes
the name and only the values to change: a left-out option keeps its stored
value, a name alone shows the season and its unlock button, `clear_goal`
removes the island goal, and `surprise_cap` sets how many surprise
recognitions one student may get in the season. `/admin feature` switches
`awards`, `redemption`, `sharing`, `reminders` and `squads`. Staff are told
squads are for students before any squad call; while `squads` is off (the
default), `/squad` stays registered and every subcommand answers that squads
are not open yet, without a database call, and `/inbox` shows no squad
invites. With `shift-quests` enabled the bot refuses to start when
`shift_quest_schema_version()` is below the version it needs (`REQUIRED_SCHEMA`
in `bot/src/quests/index.ts`, now 2) and says which migration to apply.

Most flows are buttons, selects and modals behind these commands. Every bot
reply is ephemeral. Channel posts happen only for: help requests (the
community help channel, or the staff channel for mentors-only requests),
review and proposal notices (staff channel, title only), and celebrations,
peer recognitions and coworking intentions after the author confirms a
preview (and, for a recognition, after the peer accepts). From schema 16 the
celebrate channel also hears, unasked, when a mentor's approval of a main
quest grows a team's tree (see "Tree grew post" below).

The seven starter quests from the spec were seeded in Thai
(`20261111090500_shift_quests_starter_templates.sql`) with no reward rule.
Since 2026-11-15 the main quests are the pitfall quest map
(`20261115090000_shift_quests_pitfall_map.sql`,
[`docs/designs/shift-high-quest-pitfalls.md`](../designs/shift-high-quest-pitfalls.md)):
milestones 1 to 3 find a stakeholder, 4 to 6 build what matters, 7 scales, and
each names a pitfall on the web quest page. The first quests are retired;
ถือกุญแจเอง and the two community quests are side quests now.

## How it is built

```
Discord ──▶ bot/src/quests (thin UI) ──▶ public.shift_quest_*() ──▶ shift_quest_* tables
                 ▲                              (all rules)              (RLS on, no grants)
                 └── outbox loop ◀── shift_quest_outbox_claim()
```

- **The database holds every rule.** Each `shift_quest_*` function takes the
  caller's Discord user ID first and checks rights itself: ownership,
  application roles, conflicts of interest, versions, balances. The bot
  connects as `shift_quest_bot`, which can execute those functions and read
  no table. Nothing is reachable through the Supabase Data API.
- **Application roles, not Discord permissions.** `reviewer`, `admin` and
  `fulfillment` live in `shift_quest_members.roles`. Server admins get
  nothing automatically. Students qualify by holding a Discord role an admin
  names with `/admin student-role`; until one is named the pilot is closed.
- **Copy lives in one file**, `bot/src/quests/copy.ts`. The database queues
  `kind` + `params`; the bot renders the words.
- **Delivery is durable.** Channel posts and DMs go through
  `shift_quest_outbox` with a dedupe key. A missing channel parks the message
  until it is configured; a failed send retries with backoff; nothing a
  student did is undone by a Discord error.

## What is stored, and what is not

Stored: a member row (opaque ID, Discord ID, display name, preferences,
roles), projects and consenting memberships, quests and their revisions,
reviews and appeals, journal entries, coworking intentions and reflections,
help requests, ownership checks, shares, the coin ledger, redemptions, private
notices, data requests, and an audit trail of who did what to which record
(no free text).

Not stored: message content, voice time, screen share, audio, passwords,
tokens, contact details, test users' identities. Browsing the bot stores
nothing; only `/start` creates a member.

Photo evidence (schema 14, `20261115130000_shift_quest_evidence_photos.sql`):
up to 3 photos per submission revision, re-encoded to WebP with no metadata
(no EXIF or GPS), in the private Storage bucket `shift-quest-evidence`. The
database stores only each photo's path, byte size and pixel size; the image
lives in Storage. Seen by the submitter, team-visible teammates, reviewers and
admins (and from schema 15 the peers checking it). The export lists them;
erasure and every other removal queue the objects for the website's daily
deletion job (`/api/cron/shift-island-trash`).

The one thing the bot notices on its own (from schema 7,
`20261111093000_shift_quest_campfire.sql`) is who is in the coworking voice
channel right now, for the island's campfire:

- **Stored**: live presence in the coworking voice channel only, one row per
  person in it now (Discord ID, channel ID, display name, `joined_at`) in
  `shift_quest_voice_presence`, plus the bot's heartbeat in
  `shift_quest_voice_state`. Anyone in the channel counts, member or not,
  adult or student: it is a group space, and nothing here opens a 1:1 channel.
  Other voice channels are never written. The row is not linked to a member,
  project or plot, and is not part of `/data`: it exists only while the person
  is in the channel.
- **Deleted**: on leave, the row is deleted at once. The bot replaces the
  whole table from Discord's voice cache on every start (ready), resume and
  clean stop, so a missed event never lingers. If the bot goes silent, the
  web shows the campfire as empty 3 minutes after its last heartbeat. There is
  no history, no voice time and no audio.
- **Shown**: the island page carries only the count and the join link. Names
  (as the server shows them) load only when a signed-in, eligible SHIFT
  student taps the campfire on `/shift/island`. People sit only at the
  campfire, never at their plot, so nothing ties a name to a project.
- **Who can reach it**: `shift_quest_voice_set`, `_sync` and `_beat` are
  granted to `shift_quest_bot` (and `service_role`) only, never the website;
  `shift_quest_campfire` (the privacy-shaped read, no Discord IDs) to
  `shift_quest_web` (and `service_role`) only, never the bot. The tables have
  RLS on, no policies and no Data API access.
- `coworking_channel_id` may be a voice channel (`/admin channel
  kind:coworking`). Intention posts then land in that voice channel's text
  chat. A text channel still works for intentions; the campfire then stays
  empty, and the bot logs one warning. The bot must be able to view the voice
  channel.
- **Only while students can see it**: the bot publishes who sits in the
  channel only while a student role (or `@everyone`, when no student role is
  set) can view and join it, the rule `/admin channel` checks when it is set.
  The bot checks again on every sync, before every voice write, on a channel
  update or delete, and on every heartbeat (which catches role permission
  edits and changed student roles, from `shift_quest_voice_beat`). If staff
  make the channel private later, the campfire is synced empty at once,
  nothing per person is written while it stays closed, and the bot logs one
  warning with no names.
- **The evening guest (schema 21)**: on every check of the guest's rest
  (19:25 to 19:30 Bangkok) the bot passes the ids in the room to the
  database; it keeps only which teams were there and, once settled, each
  team's roll (one row per team and night: the team, the guest, the look or
  none), never who sat there or when, and deletes those rows the next day
  (for a team of one, the row is that student's until then). A won look is a
  team gift kept with its date; an erasure that leaves the team empty deletes
  both. `/data` exports the tree gifts the member earned, the team's guest
  gifts (never a teammate's own gift) and its guest rows. On a
  night the founder or a mentor sat at the fire during the rest, they are
  the guest, and the night keeps up to two staff display names (never a
  student's) until the next day or that staff member's erasure. See "The
  campfire call and the evening guest" below.

`/data` exports everything about the caller as JSON. An approved erasure
(`/admin data`) deletes the journal, help requests, shares and notices,
redacts submissions, reviews and appeals, strips their words and name from
queued messages and from other people's notices, and unlinks the Discord ID.
Ledger rows and quest states stay, keyed by an opaque ID, so balances and
audits still add up. The ledger never holds student-written text (award rows
say `quest_award`; the title is read from the quest, which erasure redacts),
but reversal reasons are written by an admin and kept forever: never put a
name or personal detail in one. Messages already posted in Discord are not
deleted by the bot; an admin removes those by hand.

The come-back DM and the return card (schema 23) store the member's choice
(`away_dm`: yes, no or never asked, and `away_dm_at`) and one row per
stretch away in `shift_quest_away_answers`: the day the stretch began, one
of six reasons or none (a skip), an optional line of at most 140
characters, and whether a come-back DM for that stretch was sent. Lines
are cleared after 90 days; reasons and rows stay. No history of days away
is stored: it is computed when read. `/data` exports the choice and the
answers, and erasure deletes the answers and clears the choice.

The last admin cannot be erased; grant another admin first.

## Invariants and where they are enforced

| Spec acceptance criterion | Enforced in | Tested in |
|---|---|---|
| Understand, choose, find help with no coins and no public sharing | `/start`, `/help` need no coins; sharing off by default | `bot_flows.ts` |
| Pause, resume, resize, replace without penalty | `shift_quest_set_state`, `shift_quest_update` (versioned) | `db_rules.ts` |
| A negative test with a credible reflection can pass | Review is human; no outcome checks | `db_rules.ts` |
| Coworking and screen share never mint coins | No path from `work_*` to the ledger | `db_rules.ts` |
| Reviewer cannot approve an old or withdrawn revision, their own, or a conflicted one | `shift_quest_review_decide` (row lock, latest revision, `shift_quest__conflicted`) | `db_rules.ts` |
| Retried and concurrent approvals credit once | Row lock + unique `source_key` `award:<quest>:<member>` | `db_rules.ts` (two connections) |
| Team credit needs explicit contributions and a configured allocation | `shift_quest__issue_award` (`contributions_pending`, `team_allocation_missing`) | both |
| Concurrent redemption cannot overspend balance or stock; cancel releases once | `shift_quest_redeem`, `shift_quest__release` (member then item locks, `release:<id>` key, allowed statuses checked under the lock, expected price) | `db_rules.ts` (two connections) |
| Public posts need a confirmed preview and the peer's consent | `shift_quest_share_*` | both |
| Ownership blockers become help; mentor-held access needs a continuation path | `shift_quest_ownership_set` + table check | `db_rules.ts` |
| Opted-out students get no reminders; pausing rewards keeps help | `shift_quest_enqueue_reminders`, `shift_quest_outbox_claim` | `db_rules.ts` |
| Export and erasure; no personal data in logs or fixtures | `shift_quest_data_export`, `shift_quest_admin_erase`; bot logs SQLSTATE only | `db_rules.ts`, unit tests |
| Restart recovers pending work without duplicates | Everything is in the database; outbox leases expire and are reclaimed | `db_rules.ts` |
| Incomplete reward configuration keeps redemption disabled | `shift_quest_admin_set` refuses with the missing items | both |

Run them: `pnpm test:db:quests` (throwaway Postgres, needs a local Postgres
15+ install) and `pnpm test bot/src`.

Locks: every mutex is `FOR NO KEY UPDATE` (foreign-key checks take
`KEY SHARE`, which it does not block), and the order is always quest, then
the project's plot, then members, then catalog item, then redemption; the
active season row comes last. An approval (and an award retry) locks every
member it may touch in one sorted pass right after the plot
(`shift_quest__lock_approval_members`: the confirmed contributors and the
project's active members), so later member locks are re-entrant. Joining or
leaving a project takes the plot lock, so that set cannot change under an
approval: leaving first locks the leaver's open milestone quests on the
project (the ones it releases), then the plot; joining takes the plot, then
(with seasons) the project's active members in one sorted pass. Erasure locks
the member's quests, then the plots of their active projects, then the
member. A season or unlock edit locks every plot, then every member, then
the season row. A lock wait that still loses a race (deadlock,
serialization failure, timeout) reaches the student as "try again", never
as a generic error.

Privileges: no `shift_quest_*` function, table or sequence is open to
`PUBLIC`, `anon` or `authenticated`; the bot executes every entry point
except `shift_quest_bootstrap_admin` and no helper (`shift_quest__*`), and
reads no table. `db_rules.ts` checks this from the catalog for every object,
and `run-local.sh` checks it after a single pass and for wave 1 alone.

The SQL was reviewed independently (Fable 5.2, 2026-11-11). Its six findings
(erasure leftovers, a cross-project conflict of interest, an erased teammate
blocking an award, repeat appeals, foreign-key deadlocks, a cancel-after-start
race) are fixed and covered by the regression block in `db_rules.ts`.

## Design choices made where the spec left room

These are defaults, easy to change; flag any that are wrong.

- **No DMs by default.** Private notices live in `/inbox` (ephemeral). A
  student can opt in to a content-free DM nudge, opt-in reminders are DMs,
  and from schema 23 a student who said yes on the island gets the
  come-back DM (outbox kind `away`): one link to the island after a stretch
  away, never a question (see "The come-back DM and the return card"
  below). Those three are the only DM kinds; the outbox claim drops any
  other kind addressed to a DM. The bot never reads DMs, matching the
  safeguarding rules in `bot/README.md`.
- **Submission previews are held in memory** for 30 minutes before the
  student picks who sees it. A bot restart loses an unconfirmed preview,
  never a submitted one.
- **A reward rule's cap counts awards that still stand**: an award reversed
  in full frees its place; a partly reversed one still counts.
- **One appeal per declined revision.** A different reviewer decides it; if
  they decline too, the student can rework and submit a new revision or start
  a follow-up quest.
- **Repeats** of a repeatable quest earn only when the reviewer presses
  "approve + different from before".
- **Awards withheld while paused are not back-filled automatically.** A
  reviewer can retry each one from `/review awards`.
- **Reversals may take a balance below zero** if the coins were already
  spent; a negative balance just blocks redemption.

## Island and seasons (data)

The database side of SHIFT High Island (plan:
[`docs/designs/shift-high-island.md`](../designs/shift-high-island.md)), in
two migrations, with small hooks in the earlier files:

- **Wave 1, the island core:** `20261111090700_shift_quests_island.sql`
  (plots, milestones, the map, check-ins, rest). It applies and works on its
  own: where wave-1 code needs a season answer it calls a hook that is a
  no-op here (`shift_quest__island_season`, `__island_extras`,
  `__season_after_approval`, `__season_report`, `__island_export`,
  `__island_erase`, `__on_role_grant`, `__on_project_join`,
  `__feature_flags`, `__set_feature`).
- **Wave 2, seasons:** `20261111090800_shift_quests_seasons.sql` (seasons,
  dated unlocks, the island goal, recognitions, squads, the weekly post). It
  replaces those hooks with `CREATE OR REPLACE` (same signatures). No wave-1
  file names a wave-2 table.

`shift_quest_schema_version()` returns 1 with wave 1 alone and 2 with both,
for the bot's startup check. Tested in
`supabase/tests/shift_quests/island_rules.ts`, which `run-local.sh` runs on
the full schema and again with `SHIFT_QUESTS_WAVE=1` on a database with wave
1 alone; that run ends by applying wave 2 (twice) to the populated database.

**Tree stage.** Each starter template carries `milestone` 1 to 7 (unique among
published templates), and a quest chosen from it copies it into
`shift_quest_instances.milestone`. A project's stage is the number of
distinct milestones with an approved quest filed under it: any member's
quest, any order, all time. Nothing lowers it: an approved quest is never
re-decided, archived or moved, and a member leaving takes nothing away. Taps,
notes, coworking and proposed quests never change it.

**One open quest per milestone.** A project has at most one open (active,
paused, submitted, clarification or appealed) quest per milestone: the unique
index `shift_quest_instances_one_open_milestone`. `shift_quest_milestone_submit`
reuses it only when the caller holds it; a teammate's is refused with
`milestone_open` (`/island` shows who holds it in `in_flight.owner`), and one
under appeal with `milestone_appealed`. Choosing the template
(`shift_quest_choose`) and appealing a declined quest (`shift_quest_appeal`)
refuse a second one with `milestone_open` too. Teammates pressing the same
milestone at once take turns on an advisory lock keyed by project and
milestone.

**Leaving frees what you were working on.** When a member leaves a project
(`shift_quest_project_leave`), their open milestone quests on it that are not
with the reviewers (active, paused, clarification) are archived, version + 1,
with any pending revision withdrawn (`shift_quest__release_milestones`), so a
teammate can take the milestone at once. Submitted and appealed ones stay for
the reviewers; deciding them frees the milestone (an approval still grows the
tree). Erasure archives every open quest of the erased member, version + 1,
submitted and appealed ones included, because their words are redacted and
there is nothing left to review.

**Plots, names and privacy.** `shift_quest_plots` gives every project a stable
slot (the lowest free one, assigned on create; existing projects are
backfilled). Archived projects keep their slot but are not drawn. Consent is
per member (`shift_quest_project_members.show_name`), off by default, and
cleared on leaving and on every re-invite. A plot shows its real stage,
decorations and name to everyone only while it has an active member and
every active member consented. Its own active members always see its stage
and decorations (the name only with full consent). Everyone else, including
the weekly post, sees the slot only: stage 0, no decorations, no name,
`plain: true`. One helper (`shift_quest__plot_json`) builds both maps. Neither
map carries a Discord ID, member ID or display name.
`shift_quest_island_map` refuses a null caller (`not_started`); the weekly
post uses `shift_quest_island_post_map()`.

**Check-ins.** `shift_quest_progress.kind` is `tap` (no words, one per member
per Bangkok day, a second tap returns the first) or `note` (`changed`
required). The journal (`/progress`) lists and edits notes only. Taps are
only ever counted, never listed: by the report, by the plaza's visitors
(schema 18) and by the nightly island news (schema 19), which shows how many
members checked in island-wide, with no number for 1 or 2. A tap never grows
a tree.

**Season counting (wave 2).** One helper, `shift_quest__season_approvals`,
decides every season number: demo-day bars, dated unlocks, the island goal,
squad progress and the report. A milestone counts when its quest was approved
and its qualifying submission falls in the window, in Bangkok whole days:
from `starts_on` 00:00 to the end of demo day (bars), of the unlock's deadline
or of the goal deadline. The qualifying submission is the first of the
unbroken chain that ended in the approval: a clarification or a replaced
revision continues it, a withdrawal or a decline breaks it. So slow review
never costs a student, and a submission pending at the cutoff counts once it
is approved. The count is one per distinct milestone, plus each further
approval of milestone 3 or 4 the reviewer confirmed as distinct (a new real
test counts again). The tree stage stays all-time, so a new season starts
from the current tree but counts only fresh work.

**Pending at the cutoff.** The demo-day bars have two numbers. The confirmed
one counts approved work only and is the only one that grants anything. The
provisional one (`shift_quest__season_pending`, `__season_count`) also counts
milestone work submitted in the window that a mentor has not decided yet (a
pending revision, or a declined one under appeal), by the same chain rule; it
adds only milestones not already counted. So a student whose slot rests on
work still waiting at the cutoff sees "รอพี่เลี้ยงยืนยัน" on `/island` instead
of losing the slot, and staff see in `/admin report` how many projects reach
each bar with pending work and how many milestone submissions they still have
to decide before demo day. A decline takes it back out; work sent after the
cutoff never counts.

**Seasons.** At most one `active` season. A gallery table needs at least
`table_bar` counted milestones including milestone 2; a stage slot needs
`stage_bar` including milestone 3. `shift_quest_admin_season` creates a
season by name or updates a draft or active one: on an update every argument
left null keeps its stored value, and `p_clear_goal` removes the goal.
`p_surprise_cap` (default 1, 0 or more, `bad_input` below 0) is the season's
cap on surprise recognitions per member.

**Island goal.** `goal_target` non-archived projects with `goal_milestone`
counted by the goal deadline. When it is reached, `goal_reached_at` is set
once (under the season row, which is locked last), and the goal stays
reached even if a project is archived or erased later. Changing the goal's
milestone, target or deadline clears the mark and checks it again at once.

**Dated unlocks.** Every active member of a non-archived project that meets
an unlock (counted milestones by the end of its deadline) earns it, whenever
that happens: when the unlock is created or edited, when the season is
created, edited or activated (a sweep over the whole island), after every
approval on the project, and when a member joins the project
(`shift_quest__on_project_join`, called by `shift_quest_project_create` and by
`shift_quest_project_respond` on accept). It does not matter when the unlock
was created, when the member joined or when they were last active: a student
who joins a project that already meets an unlock earns it at once (a join
grant has no actor on its ledger row). A join that races the approval reaching
a count waits on the plot lock and then earns it too. Each grant is recorded once (primary
key) and credited at most once, under the unlock's published rule and its
cap, with source key `unlock:<unlock>:<member>` and ledger kind `award`. A
grant made while awards are off is recorded and told with no coins, and is
never paid later. Once anyone earned an unlock it can only get easier (a
lower count or a later deadline) and its rule stays; anything else is
`unlock_has_grants`.

**Recognitions.** Admin-only, never oneself, 0 to 200 coins (0 means words
only; coins need awards to be live). Per member per season, counted under the
member lock after the request-key lookup: at most the season's `surprise_cap`
surprise recognitions (no category; 1 by default, and 1 when no season is
active), and at most 200 coins from all recognitions (`recognition_cap`).
Category awards (demo-day categories) have no count cap. A retry with the
same request key is still a no-op. The student sees the reason in their
notice. The reason and category are written by an admin and **kept forever,
also after the member is erased: never put a name or personal detail in
them.** The ledger row says only `recognition`.

**Squads.** Behind a switch, `shift_quest_settings.squads_enabled`, off by
default and set with `shift_quest_admin_set(actor, 'squads', 'on'|'off')` (no
blockers; `/admin feature squads`). While it is off, starting a squad,
inviting and answering an invite are `squads_off`; viewing, leaving and
withdrawing an invite still work, so nothing that exists is lost. The session
carries it as `settings.squads`. Students only: anyone holding a staff role
can neither start nor join nor be invited to a squad (`staff_no_squad`), and
granting a role ends the holder's squad places and invites. At most 4 active
members and live invites; an invite lives 3 days, and the member who sent it
can withdraw it (`shift_quest_squad_withdraw`), which also removes it from
the invitee's inbox. A window of 1 to 28 days (default 14) from the day it is
created. A squad is `forming` until 3 members are active, then `running`, then
`ended` after its window. A member is active in at most one squad per season
whose window has not ended. Only active members see a squad. Its progress is
one group number, shown only once the squad is not forming: counted
milestones in the window on the active members' current projects, each
project once. No member ever carries a number of their own.

**Weekly island post.** `shift_quest_enqueue_island_post` (the bot calls it
every minute) queues one `island_weekly` post to the celebrate channel on
Mondays 18:00 to 18:59 Bangkok time, only during an active season and while
sharing is on, deduplicated per ISO week (`island:2026-W47`). Its params hold
the week and goal counts only; the bot draws the image from
`shift_quest_island_post_map()` when it sends.

**Erasure** ends the member's squad places and invites, renames every squad
they created to `[erased]` (also when others are still in it) and puts
`[erased]` in place of its name in other people's squad invites, does the
same for the name of a project they created that no one is left on in
project invites, clears their name consent, and deletes their taps with the
rest of the journal. Earned unlocks and recognitions stay, keyed by the
opaque ID. **The report** adds an `island` block: projects by stage, taps in
the window, members resting, and with wave 2 the active season's goal, the
bar counts confirmed and with pending work (`projects_at_table_bar`,
`projects_at_stage_bar`, `projects_at_table_bar_with_pending`,
`projects_at_stage_bar_with_pending`), `milestones_pending_review`, unlocks
earned, recognitions, running and forming squads. No names.

Functions the bot calls (all take the caller's Discord ID first, except the
worker functions):

| Function | Returns |
|---|---|
| `shift_quest_schema_version()` | 1 (wave 1 alone) or 2 (with seasons) |
| `shift_quest_island(actor)` | `{project: null \| {id, name, route, slot, stage, milestones_done[], next_milestone, show_name, name_visible}, milestones: [{milestone, template_id, title, purpose, evidence_criteria, reflection_prompt, done, in_flight: null \| {instance_id, state, version, mine, owner}}], taps_today, resting, season}`; `season` is null without an active season, else `{id, name, starts_on, ends_on, demo_day, days_to_demo, table_bar, stage_bar, stage_at_cutoff, season_milestones[], qualifies: 'stage' \| 'table' \| null, stage_with_pending, qualifies_with_pending: 'stage' \| 'table' \| null, goal, unlocks: [{id, label, milestone_count, deadline, expired, earned}]}` (`stage_at_cutoff` is the confirmed count; the `_with_pending` pair also counts work in the window a mentor has not decided yet) |
| `shift_quest_island_map(actor)` | `{plots: [{slot, stage, visitor, key, helper, lantern, name, mine, plain}], goal: null \| {milestone, target, count, deadline, unlock, reached, reached_at}, season: null \| {name, demo_day, days_to_demo}}`; a null actor is `not_started` |
| `shift_quest_island_post_map()` | the same shape as seen by an outsider (`mine` always false) |
| `shift_quest_island_optin(actor, project \| null, show)` | `{project_id, show_name, project_name_visible}` |
| `shift_quest_checkin(actor, note \| null)` | `{kind, taps_today, progress_id}` |
| `shift_quest_milestone_submit(actor, milestone, proof, reflection, artifact_url)` | `{instance_id, submission_id, revision, version, created}` |
| `shift_quest_rest(actor, on)` | `{paused, resumed}` |
| `shift_quest_squad_create(actor, name, target, days = 14)` | squad id |
| `shift_quest_squad_invite(actor, squad, invitee)`, `shift_quest_squad_respond(actor, squad, accept)`, `shift_quest_squad_withdraw(actor, squad, invitee)`, `shift_quest_squad_leave(actor, squad)` | nothing |
| `shift_quest_squad_mine(actor)` | `[{id, name, status, starts_on, ends_on, phase, running, members_active, invite_expires_at}]` (active places and live invites; staff get `[]`) |
| `shift_quest_squad_view(actor, squad)` | `{id, name, target, starts_on, ends_on, days_left, phase, running, members_active, milestones_gained, members: [{name, me}]}`; `milestones_gained` is null while `forming` |
| `shift_quest_admin_season(actor, name, starts_on, ends_on, demo_day, table_bar, stage_bar, goal_milestone, goal_target, goal_deadline, goal_unlock, activate, clear_goal = false, surprise_cap = null)` | the season with its unlocks and `surprise_cap` (by name: creates, or updates a draft or active one, keeping stored values for null arguments; activating closes the other) |
| `shift_quest_admin_unlock(actor, season, label, milestone_count, deadline, rule_key)` | unlock id (by label: creates or updates, then grants it to everyone who meets it) |
| `shift_quest_admin_recognize(actor, target, amount, reason, category, request_key)` | `{entry_id, recognition_id, duplicate, balance?}` |
| `shift_quest_enqueue_island_post(now)` | 1 if queued, else 0 |

`shift_quest_review_decide` also returns `island: {milestone, stage,
unlocks_earned}` and puts `milestone` and `stage` in the `review_approved`
notice. New notices: `unlock_earned {label, amount}`, `recognized {category,
amount, reason}`, `squad_invite {squad_id, name, from, actor_id}`. New
refusals: `milestone_done`, `milestone_open`, `milestone_appealed`,
`awards_paused`, `bad_dates`, `not_squad_member`, `staff_no_squad`,
`squad_full`, `squad_limit`, `squad_closed`, `squads_off`, `recognition_cap`,
`unlock_has_grants`. `shift_quest_session` adds `settings.squads` and
`shift_quest_admin_status` adds `settings.squads_enabled` (both false without
wave 2); `shift_quest_admin_set` takes the key `squads`.

### Roots (schemas 10 and 11)

`20261113090000_shift_quest_roots` (design:
`docs/superpowers/specs/2026-11-13-shift-campfire-rounds-roots-design.md`)
lets reflections grow a tree's **roots**, a second layer drawn over the
tree's soil. The 7 stages still come only from mentor-confirmed milestones,
and coins and shop gates stay on stage. Nothing new is stored: roots are
counted from the progress journal at read time.

- **What counts.** A `shift_quest_progress` row with `kind = 'note'` whose
  `learned` has at least 10 characters (the journal trims it on write),
  whose `project_id` is the tree's project (the writer's current project when
  they wrote it), by someone who is an active member now. At most 3 count per
  member per Bangkok day (`created_at` in Asia/Bangkok), the earliest first.
  A member who leaves takes their reflections along; erasure already deletes
  the journal. Private and team notes count alike.
- **Writing a reflection.** Discord's `/island` main action row opens the same
  learned/stuck form as the campfire close button, without starting or ending
  a work session. It saves a private `shift_quest_progress_add` note; a filled
  blocker offers the separate help choice. A missing project at submit time
  shows the existing claim-plot card, so the note is not saved without a tree.
  On the web (`20261114100000_shift_quest_web_reflect` grants
  `shift_quest_progress_add` to `shift_quest_web`), the check-in comes before
  the work and is the next-step card's tap (`NextStepCard`, the island's gold
  card): while the day is open, the first tap that leads to work saves the
  day's tap quietly (`checkIn`) and opens the quest, with no screen in
  between. Inside the quest the student is working on, a folded, optional
  "วันนี้จะลงมือทำอะไร" (`DayIntention`, the `keepIntention` action) saves a
  private intention as a note's `next_step` under their own quest instance
  (not counted toward roots, and never a second tap). Back later the same day,
  the card shows the intention (kept on the browser). One optional line on how
  the work went (`RootsLine`), saved with `learned` so it counts toward roots,
  sits in the tree sheet that tapping your own tree opens, under the roots.
  ติดตรงไหน? is a quiet line under the quest page's checklist. A check-in never
  changes the tree's stage.
- **What is shown.** `shift_quest_island_roots()` (bot and website, no
  caller) returns `[{slot, roots}]` for drawn plots with roots above 0: level
  1 (1 to 4 counted), 2 (5 to 14) or 3 (15 or more). Never a count, a name,
  an id or journal text. Only plots every active member agreed to show (and,
  with `consent_required`, have consent) get roots, so a quiet team's
  writing is never measured in public; the scene also draws roots 0 on every
  plain plot. From schema 11 (`20261113173515_shift_quest_own_roots`),
  `shift_quest_island_my_roots(actor text)` returns only the current project's
  level, including quiet trees, or 0 for no project or an archived project.
  It shares an internal counter with the public read. Only trusted server
  roles can call it.
- **Where.** The live post, `/island` and the island page (picture, living
  canvas and the bot's GIF), merged by slot in `bot/src/quests/island/roots.ts`.
  The member page, picture route and ephemeral `/island` override only the
  caller's own plot from schema 11, falling back to the outsider value on
  error or older schemas. The public live post never uses the own-tree read.
  Both read public roots only from schema 10 and draw no roots below it or when the
  read fails (logged once per cause); the page and the post never fail
  because of it. Tested in `supabase/tests/shift_quests/roots.ts` and
  `bot/src/quests/__tests__/roots.test.ts`.

### Campfire chime (Discord voice)

As each 🔥 focus and 🌊 rest starts (`bot/src/quests/rounds.ts`) while someone
sits at the fire, the bot joins the coworking voice channel, plays a short
chime (`bot/assets/sounds/focus.ogg` rising, `rest.ogg` falling) and leaves
(`bot/src/quests/chime.ts`, `@discordjs/voice`). Ogg Opus goes to Discord as
is, so the image needs no encoder or ffmpeg. It chimes only within a minute of
a phase starting, so a late arrival or a restart mid-round stays silent, and
one chime plays at a time. The bot is never counted as a sitter. It says
nothing; the round message's 🎯 ตั้งเป้ารอบนี้ carries the goal. Needs Connect
and Speak in the channel (warns once without them). `SHIFT_ROUND_CHIME=off`
mutes it.

**Rest music.** About 80 s before each rest the bot joins; a minute before the
rest it starts `rest-short.ogg` (or `rest-long.ogg`), which fades in over that
minute, plays through the rest and fades out. As the next focus starts it
stops the music, plays the focus chime on the same connection and leaves. It
leaves at once when nobody is left at the fire or the rhythm changes. The
music is synthesised by `bot/scripts/make-campfire-music.mjs` (pad, plucks,
bass, a little crackle), so there is no licence to track. If the track cannot
start within 10 s of its time (someone sat down late, a slow join), that rest
has no music, since the track would be cut off at full volume; the chimes
still play. `SHIFT_REST_MUSIC=off` mutes only the music.

**Long rounds (⏳).** Every round message has ⏳ รอบยาว 50 นาที: anyone at the
fire switches the whole fire to 50 minutes of focus and 10 of rest (one round
an hour, :00 to :50), and 🔥 switches back. One rhythm for everyone, held in
the bot's memory only; a restart, or the fire staying empty for 5 minutes,
goes back to 25 and 5; a press while the fire is empty restarts those 5
minutes. Each button names the rhythm it asks for, so two quick presses agree.
Switching redraws the round message without a chime, unless the switch moves
the fire into another phase: then that phase's chime plays (with no music for
a rest begun this way).

### Quest card and campfire encounters (Discord)

Phases 4 and 5 of
`docs/superpowers/specs/2026-11-13-shift-campfire-rounds-roots-design.md`.
No migration and no new command: the bot already executes the board
functions (the grant loop of `20261111090900`), and nothing new is stored.

- **Quest card** (`bot/src/quests/handlers/board.ts`). "📜 กระดานเควสต์" on the
  island card and the live post's panel (the panel's `sq|lp|quests` button,
  which used to open 📋) reads `shift_quest_board(actor)`, the web board's own
  read, and shows one line per quest with its state: the next main quest for
  the tree (the lowest one outside 6 and 7 not yet passed) and the caller's
  other open main quests, the community quests (6 and 7), and the side quests
  that are not locked (the caller's open ones first; locked ones are counted,
  and all of them are in the menu). Tile states come from
  `lib/supabase/shift-quests/board.ts`, as on the web. Actions: 🌟 opens the
  island's milestone picker (`shift_quest_milestone_submit`), a side quest's
  card offers 🧭 take it (`shift_quest_side_choose`) and 🌟 send it
  (`shift_quest_side_submit`, proof and the quest's question), or opens the
  caller's own open one; 📋 งานที่ส่งไว้ (`shift_quest_my_quests`) stays one
  tap away; "🌐 กระดานบนเว็บ" opens `/shift/island?at=board`, which opens the
  board sheet. Side quests pay only through their mentor review, as on the web.
- **Encounters** (`bot/src/quests/rounds.ts`, `handlers/rounds.ts` `rd_enc`,
  copy `R.encounters`, DRAFT). On about one 🌊 rest in three (a hash of the
  round number, so a restart never rerolls), the round's public message adds
  one moment from the lore (a person from the boat, a bottle, a gull, a mentor
  passing) and a button. Everyone at the fire sees the same lines and names no
  one. The button answers privately, deferred first and never an edit of the
  round message: it reads the presser's board and shows one side quest open
  to them, starting from the same place in the board's order for everyone in
  that round (also from the round number), on their project's route first.
  With none open it says so and points to the board (or to claiming a plot).
  Nothing is stored per person, and being at the fire pays nothing.

Tested in `bot/src/quests/__tests__/board.test.ts` and `rounds.test.ts`
(no new database call order in existing flows, so `supabase/tests` is
unchanged).

## Before a pilot

1. Decide the spec's open items that block each feature (amounts, caps, team
   allocation, terms, budget, stock, fulfillment owner, retention,
   eligibility, moderation owner). The bot runs without them; only the
   features that need them stay off.
2. Have the Thai in `bot/src/quests/copy.ts` and the starter quests reviewed
   (see "Thai copy review" in `AGENTS.md`).
3. Decide how this sits with **shift-voice**: that module records voice time,
   mic, screen share and camera for students of a SHIFT round in session.
   The quest bot never uses those, and its intro says only that *quests* do
   not count voice time or record audio or screens. If pilot students can
   also be in a running round, tell them, or exclude them. The campfire
   (schema 7) is separate: its own listener, its own tables, live presence in
   the coworking channel only, no history (see "What is stored").
4. Apply the migrations (`supabase db push`, production, after an explicit
   go), set the `shift_quest_bot` password with `pnpm shift:role-passwords`
   (it sends a SCRAM verifier), and put its pooler URL in `bot.env` as
   `SHIFT_QUEST_DATABASE_URL`. The whole order, with commands and checks:
   [`docs/runbooks/shift-high-island-rollout.md`](../runbooks/shift-high-island-rollout.md).
5. Make the first admin once, from a trusted shell:
   `select public.shift_quest_bootstrap_admin('<discord user id>', '<name>');`
6. Add `shift-quests` to `BOT_MODULES`, deploy with `bot/deploy.sh`, run
   `pnpm bot:register`, then in Discord: `/admin channel` (help, staff,
   celebrate, coworking; coworking may be a voice channel the bot can view,
   which lights the island's campfire), `/admin role` for mentors, `/admin student-role`
   for the pilot cohort, and `/admin status` to see what is still missing.

## Web board and shift_quest_web

The island website (`/shift/island`, plan:
[`docs/designs/shift-high-island-web.md`](../designs/shift-high-island-web.md))
reads and writes through `20261111090900_shift_quests_board.sql` and
`20261111091000_shift_quests_board_fixes.sql`, applied after wave 2. They add:

- **Side quests.** Templates with `side = true` (never a milestone, so they
  never grow the tree), plus `route_keys` (null: every route; a soft filter
  shown as `route_match`, any route may take any side quest),
  `requires_milestones` (main quests the current project must have approved),
  `requires_slugs` (side quests the project must have approved, by any
  member), `branch_of` (the main quest it hangs off on the board) and `icon`.
  One `BEFORE INSERT` trigger on `shift_quest_instances`
  (`shift_quest__side_gate`) refuses a side quest without a project
  (`no_project`) or with a prerequisite missing (`quest_locked`), on every
  path: the web functions, the bot's `shift_quest_choose`, a direct insert.
  `shift_quest_templates(actor)` (the bot's browse) leaves side quests out.
- **`shift_quest_board(actor)`**: the project, the seven main quests (with
  `in_flight` as in `shift_quest_island` and `mine`), the published side
  quests (`locked`, `missing_milestones`, `missing_slugs`, `approved` in the
  project, `mine`), the caller's proposed quests and open help requests.
  `mine` is only ever the caller's own quest.
- **`shift_quest_side_choose(actor, template)`** and
  **`shift_quest_side_submit(actor, template, proof, reflection, url)`**:
  one-step side quests like `shift_quest_milestone_submit`. Refusals:
  `quest_locked`, `quest_done` (a non-repeatable side quest the project
  already has approved; it only blocks a new quest, never the caller's own
  open one), `quest_appealed`, plus the usual ones. A declined
  non-repeatable side quest is archived when the student starts it again,
  so "try again" works. A side quest belongs to the project:
  `shift_quest_choose` counts `not_repeatable` for side quests in the current
  project only, so a student who moves to a new project can do it again there.
- **`shift_quest_milestone_start(actor, milestone)`**: start a main quest from
  the board without submitting (it becomes the caller's active quest and shows
  as held to teammates). Same gates as `shift_quest_milestone_submit`, through
  one shared helper (`shift_quest__milestone_open`): the advisory lock,
  `milestone_done`, `milestone_open` (a teammate holds it),
  `milestone_appealed`; the caller's own open quest is reused, a paused one
  resumed.
- **`shift_quest_resume(actor, instance)`**: resume one paused quest the
  caller owns, of any kind (rest pauses proposed quests too, and
  `shift_quest_submit` refuses a paused one).
- **Caps on group posts** (`shift_quest__cap`, bot and website alike):
  `shift_quest_help_create` refuses with `too_many_open` at 3 open or claimed
  requests, or 5 asked in the last hour; `shift_quest_propose` at 5 open
  proposed quests a mentor has not agreed yet.
- **Eleven draft side quests** in Thai, `status = 'draft'`, no reward rule.
  **Their copy needs the founder's multi-model Thai review (`AGENTS.md`)
  before an admin publishes each slug** with `/admin template` (or
  `select public.shift_quest_admin_template_state('<admin discord id>', '<slug>', true);`).
  Nothing shows on the board until then. The sandbox publishes them all.
- **`shift_quest_schema_version()` = 4.** The bot needs 2 and keeps working;
  the website needed 4 until the canvas link below.
- **SHIFT canvas link, schema 5** (`20261111091100_shift_quest_canvas_links.sql`,
  apply after `091000`; the website needs 5, the bot still 2):
  `shift_quest_canvas_links` (one row per quest project: whiteboard board id,
  canvas frame id and project tag, no text; RLS on, no policies) and
  `shift_quest_canvas_get(actor)`, `shift_quest_canvas_link(actor, board, frame, canvas_project)`,
  `shift_quest_canvas_unlink(actor)` on the web allowlist. The website re-verifies
  the link against the whiteboard on every read and snapshots ticked notes into
  `evidence` through the existing submit functions, so review, export and erase
  are unchanged. Sandbox: `psql -h 127.0.0.1 -p <port> -U postgres -d postgres -v ON_ERROR_STOP=1 -f supabase/migrations/20261111091100_shift_quest_canvas_links.sql`.
  The three canvas functions are website-only: the bot never gets them (only
  the website can check a canvas before linking it).
- **Ownership checklist on the web, schema 6** (`20261111091200_shift_quest_ownership_web.sql`,
  apply after `091100`; the website needs 6, the bot still 2):
  `shift_quest_ownership_get(actor)` returns the current project's five items
  as `{item, state, mentor_held, updated_at}` (no notes, continuation paths or
  help ids), website-only like the canvas functions. Quest 5 (ถือกุญแจเอง)
  shows the checklist read-only, lights its first เสร็จเมื่อ item when every
  item is done (and not on a mentor's account), and `submitMainQuest`
  snapshots the states under the proof when quest 5 is sent; proof and
  checklist over 2000 characters together is refused (`text_too_long`), never
  cut. The checklist is still ticked in Discord (`/project ownership`).
  **Any later migration that repeats the bot's grant loop must keep excluding
  `shift_quest_canvas_*` and `shift_quest_ownership_get`**, or end with the
  same explicit `REVOKE ... FROM shift_quest_bot`.
- **Live island post and suggestions link, schema 8**
  (`20261111094000_shift_quest_live.sql`, apply after `093000`; the website
  still needs 6, the bot still 2, and the live post starts only from 8):
  - Settings gain two nullable channels, set with `/admin channel`:
    `live_channel_id` (`kind:live`, a text channel) and `suggest_channel_id`
    (`kind:suggest`, a forum or text channel students can see and post in;
    the command refuses a staff-only one). Below schema 8 `admin_set`
    refuses both keys with `bad_input`.
  - **The live post** (`bot/src/quests/live.ts`): one message in the live
    channel that the bot edits in place, about 5 seconds after every gateway
    ready, then only when something real changes on the island (checked once
    a minute): never on a timer, and not for a new light of the hour. Every
    10 minutes it reads the post (no edit) so one staff deleted comes back. It shows the same outsider view of the island as the
    weekly post (names and stages only for fully consented plots), tree and
    goal counts, the Demo Day countdown, and the campfire as a count only.
    The picture is a looping GIF in the light of the Bangkok hour
    (`bot/src/quests/island/gif.ts`), or the still PNG when the GIF is over
    2 MB or fails to draw.
    When Discord refuses the picture (no Attach Files, 50013, or too large,
    40005) the card goes out once more without it.
  - **Stored**: `shift_quest_live_state`, one row with the channel id and
    message id of the post (no text, no people; RLS on, `service_role`
    only). `shift_quest_live_post()` reads it with the island data and
    `shift_quest_live_mark(channel, message, previous)` writes it as a
    compare-and-set, so two overlapping bot processes never leave two posts.
    When nothing usable is stored, the bot reuses its own pinned post with
    the marker line before posting and pinning a new one. Both functions are
    bot-only, never the website.
  - `approved` adds up the confirmed milestones of the trees every member
    agreed to show, so it is always the sum of the stages on the picture.
    Quiet projects never count: students watch every edit, and a total that
    included them would give a quiet project's stage away as teams opt in
    one by one (compare two edits, or subtract your own team's stage).
  - **The website** reads the suggestions channel with
    `shift_quest_island_links(actor)` (website-only, same gate as
    `_island_map`) and shows "เสนอไอเดีย / แจ้งบั๊ก" in the island's ⋯ menu as
    `https://discord.com/channels/<DISCORD_SHIFT_GUILD_ID>/<channel>`, hidden
    while unset.
  - After deploying the bot, run `pnpm bot:register` once so the new
    `/admin channel` choices appear.

**The web role.** `shift_quest_web` is a login like `shift_quest_bot`:
`NOINHERIT`, `statement_timeout` 8s, 20 connections, `USAGE` on `public`, no
table privilege, no helper. Among the `shift_quest_*` functions it executes
exactly an allowlist. Up to schema 11 that was the student board:
`shift_quest_schema_version`, `_session`, `_start`, `_island`, `_island_map`,
`_board`, `_checkin`, `_rest`, `_resume`, `_island_optin`, `_milestone_start`,
`_milestone_submit`, `_side_choose`, `_side_submit`, `_propose`, `_submit`,
`_help_create`, `_project_create`, `_project_list`, `_project_respond`,
`_canvas_get`, `_canvas_link`, `_canvas_unlink`, `_ownership_get`,
`_campfire` (schema 7), `_island_links` (schema 8), the player functions
(schema 9), `_island_roots` (schema 10) and `_island_my_roots` (schema 11).
Later files added the tree style, the admin's own reset and island overview,
photos and the web review page, the peer check and project invitations. From
schema 17 (`20261118100000_shift_quest_web_everything.sql`, below) it also
runs the inbox, settings, sharing, data rights, review, help, fulfillment and
admin functions: the website does every flow but Discord's. Schema 18 added
`_island_visitors`, schema 22 `_deepfire` (the deep fire's lobby link and
whether the bot is ready), and schema 23 the come-back DM and return card's
five: `_away_state` and `_away_set` (also the bot's, for `/settings`), and
the website-only `_away_answer`, `_admin_away` and `_admin_away_reveal`.
Never: a helper
(`shift_quest__*`), a raw function that takes someone else's Discord id, the
outbox, the live and digest posts, voice presence, the campfire rounds, the
deep fire's heartbeat (`shift_quest_deepfire_beat`) or the come-back DM's
queue (`shift_quest_enqueue_away`).
Each migration grants by full signature and stops if one is missing; the
early ones revoked every `shift_quest_*` function from the role first, later
ones grant only. `run-local.sh` (`check_privileges`), `web_board.ts`,
`web_canvas.ts` and `docs/runbooks/shift-high-island-checks.sql` hold the
same list and fail on any extra or missing grant.

**Outside `shift_quest_*` it is not closed by default.** A LOGIN role is
always a member of `PUBLIC`, and the role has `USAGE` on `public`, so it can
execute any other function in `public` that still grants `EXECUTE` to
`PUBLIC` (the Postgres default unless a migration revoked it), over a raw SQL
session where `auth.uid()` and `auth.role()` are NULL. The same is true of
`shift_quest_bot`. The local sandbox only has the quest schema, so its
`check_privileges` cannot see these; run the runbook check below on
production before giving either role LOGIN.

**Every future student function the website needs must be added to the web
allowlist on purpose:** a later migration that grants it, plus the two test
lists. The grant loop at the end of each migration never touches
`shift_quest_web`, so a new function stays closed to the website until then,
and a function that is dropped and created again (a signature change) loses
its grant and fails the check.

Production, after an explicit go and after the bot's migrations:

1. Apply the migrations (`supabase db push`, production).
2. Check what else the logins could run (read-only; expect no rows). Every
   row is a function in `public` outside `shift_quest_*` that the role can
   execute through `PUBLIC`; revoke it from `PUBLIC` in an additive migration
   (`REVOKE EXECUTE ON FUNCTION ... FROM PUBLIC;`, then grant the roles that
   need it) before step 3:

   ```sql
   SELECT r.role, p.oid::regprocedure AS fn, p.prosecdef AS security_definer
   FROM pg_proc p
   JOIN pg_namespace n ON n.oid = p.pronamespace,
     (VALUES ('shift_quest_web'), ('shift_quest_bot')) r(role)
   WHERE n.nspname = 'public'
     AND p.proname NOT LIKE 'shift\_quest\_%'
     AND p.prosecdef
     AND has_function_privilege(r.role, p.oid, 'EXECUTE')
   UNION ALL
   SELECT r.role, c.oid::regclass::text, NULL
   FROM pg_class c
   JOIN pg_namespace n ON n.oid = c.relnamespace,
     (VALUES ('shift_quest_web'), ('shift_quest_bot')) r(role)
   WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p', 'v', 'm', 'f')
     AND has_table_privilege(r.role, c.oid, 'SELECT, INSERT, UPDATE, DELETE')
   ORDER BY 1, 2;
   ```

   Invoker functions (`prosecdef` false) cannot touch a table the role has
   no privilege on, so the first half lists definer functions only; the
   second half lists any table or view the role reaches through `PUBLIC`.
3. From a trusted shell, never in this repo: `pnpm shift:role-passwords`
   (`scripts/shift-quests-set-role-passwords.ts`) runs
   `ALTER ROLE ... WITH LOGIN PASSWORD '<SCRAM verifier>'` for both logins,
   refuses while step 2 still returns rows, and logs in as each to prove it.
   Step 2 and the grant checks are in one read-only file:
   `supabase db query --linked -o table -f docs/runbooks/shift-high-island-checks.sql`
   (no rows means all is well).
4. The pooler user is `shift_quest_web.<project ref>` on the Supavisor
   transaction pooler (port 6543, TLS against Supabase's CA). Set
   `SHIFT_QUEST_DATABASE_URL=postgresql://shift_quest_web.<project ref>:<password>@<pooler host>:6543/postgres`
   in Vercel (Production only), then redeploy. The pool is attached to the
   function lifecycle with `@vercel/functions` `attachDatabasePool` (idle
   timeout 5 s), so Fluid Compute closes idle connections before an instance
   sleeps; it keeps no session state and sends only unnamed statements, as
   transaction mode requires.
5. Publish the side quests one slug at a time, after the Thai review.

Locally: `QUEST_SANDBOX_PORT=55451 QUEST_SANDBOX_ADMIN_ID=<your Discord user id> bot/quests-sandbox.sh --db-only --reset`
prints the web URL (`postgresql://shift_quest_web:sandbox@127.0.0.1:55451/postgres`,
for `SHIFT_QUEST_DATABASE_URL` with `pnpm dev`) and a command that approves
every pending submission as the stand-in reviewer `100000000000000701` (you
cannot approve your own work). Tested in
`supabase/tests/shift_quests/web_board.ts`.

### Atomic campfire round close (schema 12)

The ✍️ form captures the actor's open work-session UUID with one fast
`shift_quest_work_open(actor)` read before opening the modal. Submission uses
`shift_quest_round_close(actor, session, learned, stuck)` to close that exact
session and write the private journal note in one transaction, reusing
`shift_quest_progress_add` validation and audit. A failed journal write leaves
the session open for retry. A stale form still journals under its captured
session's intention without closing a newer session. A null, deleted, or
foreign session journals under the campfire default and closes nothing.
Pre-upgrade forms without a captured UUID also journal only on schema 12.
Below schema 12 the bot keeps the legacy two-call close path. Schema reads are
cached per API instance, so restart the bot after the maintainer applies
`20261114090000_shift_quest_round_close.sql`. This change does not apply it.

### Photo evidence and the team's problem (schema 14)

`20261115130000_shift_quest_evidence_photos.sql` adds photos on a submission
and changing a project's ambition later; the plan is in
[`docs/designs/shift-high-quest-pitfalls.md`](../designs/shift-high-quest-pitfalls.md)
("Show work and peer check"). Website-only: `shift_quest_evidence_add`
(reserve a path: the submitter, a pending latest revision, 3 at most),
`shift_quest_evidence_remove`, `shift_quest_evidence_list` (one quest's latest
submission), `shift_quest_review_view` (the reviewers-only web page
`/shift/island/review/<submission>`), `shift_quest_storage_trash_claim` and
`_done` (the daily job) and `shift_quest_project_set_ambition`. The bot gets
`shift_quest_review_extras` (the photo count on its review card, with a link
to the web page). A trigger on the photo table queues every removed photo's
object in `shift_quest_storage_trash`, whatever removed it. The bucket is made
by `20261115130100_shift_island_evidence_bucket.sql`, kept outside the
`*shift_quest*` names because the sandbox has no storage schema. Tested in
`supabase/tests/shift_quests/evidence.ts`.

### Peer check (schema 15)

`20261115140000_shift_quest_peer_check.sql` adds the peer check: feedback
only, a mentor still decides. `shift_quest_submissions.peer_open` (the
submitter's opt-in, set by the website after a send),
`shift_quest_peer_checks` (one per peer per revision: ticked item ids, one
line, a mentor's hide) and website-only `shift_quest_peer_open`, `_queue`,
`_view`, `_check`, `_list` and `_hide`. A peer is an onboarded non-staff
student who is not conflicted with the quest (`shift_quest__conflicted`, as
for reviewers); the submitter's consent must allow it; ten checks a Bangkok
day. Peers never see the submitter's name or team; a peer's own name shows
to the team only with that peer's consent on file. Peers allowed to check a
submission may see its photos. `shift_quest_review_view` and
`shift_quest_review_extras` add the checks and their count. Export lists a
member's checks, erasure deletes them. Tested in
`supabase/tests/shift_quests/peer.ts`.

### Tree grew post (schema 16)

`20261118090000_shift_quest_tree_grew_post.sql` replaces the hook
`shift_quest__after_approval` (same body, plus one call) so that an approval
of a main quest that grows the project's tree queues one `tree_grew` post to
the celebrate channel: params `{project_id, instance_id, milestone, stage}`,
dedupe key `tree:<project>:<milestone>`. "Needs more", "not passed", side
quests, retries and repeats of a counted milestone queue nothing, and no
mentor's words are ever in it. At send time the bot calls the bot-only
`shift_quest_tree_post(project, instance)`, `{slot, title, name,
team_user_ids}`, where the name and the members' Discord ids are there only
while `shift_quest__name_visible` holds; otherwise the post says
"ทีมปริศนา" with the plot number. A named team's members are pinged unless
`PING_NAMED_TEAMS` (`bot/src/quests/outbox.ts`) is false. The bot adds 🎉 and
🌱 under the post (it needs Add Reactions there). Held while sharing is off,
like every celebrate post. **Deploy the bot before applying the migration.**
Design and decisions:
[`docs/designs/shift-island-tree-grew-post.md`](../designs/shift-island-tree-grew-post.md).
Tested in `supabase/tests/shift_quests/tree_post.ts`.

### The website does everything but Discord (schema 17)

The founder decided (2026-11-16) that the SHIFT Island bot becomes
notify-only and every student and staff flow moves to the website.
`20261118100000_shift_quest_web_everything.sql` gives the website the database
side of that; nothing changes for users until the pages ship. The website
gates every new surface on `WEB_EVERYTHING_SCHEMA = 17`
(`lib/shift-island/web-everything.ts`, `webEverythingAvailable(api)`);
`REQUIRED_SCHEMA` in `lib/supabase/shift-quests/db.ts` stays the island's
floor, so a missing migration hides the new pages instead of closing the
island.

- **Member uuids in, never Discord ids out.** The website only holds the
  signed-in user's own Discord id. Every function that used to take someone
  else's Discord id gets a website-only wrapper over the member uuid. Each
  wrapper is `SECURITY DEFINER` with `search_path = public` and checks the
  caller first (`shift_quest__student`, or `shift_quest__staff(actor,
  ARRAY['admin'])`), so a stranger or a non-admin gets the same refusal for a
  real and an unknown uuid. Two helpers nobody may call resolve the uuids:
  `shift_quest__discord_of` (a live, linked member, else `not_found`) and
  `shift_quest__contributors_of` (the caller and duplicates removed, then at
  most 8 or `bad_input`, any miss `contributor_not_teammate`; 8 teammates
  plus the caller's own uuid is accepted).
- **Students.** `shift_quest_project_teammates` (the picker: active, started,
  non-staff teammates of the current project, not the caller),
  `shift_quest_islanders` (who to thank: started non-staff students, teammates
  first, a 2 to 80 character search, 20 at most; staff callers are
  `not_eligible`), `shift_quest_share_draft` (celebrate an approved quest or
  thank a started student; `intention` stays with the campfire; 5
  celebration or thank-you drafts in 24 hours, cancelled ones included, then
  `share_limit`; the campfire's intentions from Discord do not count), `shift_quest_milestone_submit_team` and
  `shift_quest_side_submit_team` (the caller's own part plus teammates who
  helped: named teammates make the proof visible to the team, none means
  reviewers only; on side quests only `side-help-a-builder` and
  `side-improve-community` take teammates, else `bad_input`; proposed quests
  keep the plain submit). Granted as they are: `_inbox_list`, `_help_mine`,
  `_help_withdraw`, `_update_prefs`, `_contribution_respond`, `_share_get`,
  `_share_confirm`, `_share_cancel`, `_share_respond`, `_data_export`,
  `_data_request`.
- **Reviewers and fulfillment.** `_review_queue`, `_review_get`,
  `_review_decide`, `_proposal_get`, `_proposal_agree`, `_help_queue`,
  `_help_update`, `_awards_pending`, `_issue_award`, `_fulfill_queue`,
  `_fulfill_update`. The web review page calls `_review_get` first (it
  refuses a conflicted reviewer and audits), then `_review_view`.
- **Admins.** `shift_quest_admin_web_status` (`_admin_status` with every
  Discord id in `settings` replaced: `help_channel_id` becomes
  `help_channel: true|false`, and so on for each `*_channel_id`, and
  `student_role_ids` becomes the count `student_roles`; the rest unchanged),
  `shift_quest_admin_setting` (the switches `awards`,
  `redemption`, `sharing`, `reminders` and the four published terms; channels
  and Discord student roles stay with `/admin channel` and
  `/admin student-role`, squads are dropped; anything else is `bad_input`,
  after the admin check; it returns the web status),
  `shift_quest_admin_members` (search, staff included, `{id, name, roles,
  started}`), `shift_quest_admin_member` (roles, started, current project,
  consent, balance and 25 ledger entries), `shift_quest_admin_member_role`
  (members who already have a row; **new staff are added in Discord with
  `/admin role`**, the only verified way to map a new Discord user),
  `shift_quest_admin_member_recognize`, `shift_quest_admin_member_award`,
  `shift_quest_admin_member_consent_reset` and `shift_quest_admin_seasons`
  (draft and active seasons with their unlocks, for `_admin_unlock`, without
  the island lock). Granted as they are: `_admin_reverse`, `_admin_report`,
  `_admin_rule`, `_admin_rule_retire`, `_admin_templates`,
  `_admin_template_state`, `_admin_template_rule`, `_admin_catalog_list`,
  `_admin_catalog`, `_admin_catalog_gate`, `_admin_season`, `_admin_unlock`,
  `_admin_island_status`, `_admin_island_set`, `_admin_data_requests`,
  `_admin_data_close`, `_admin_erase`.
- **Request keys.** The browser makes one uuid per form open (never per
  click); the wrappers store `web-recog:<uuid>` (recognitions) and
  `web-award:<uuid>` (staff awards, so `staff:web-award:<uuid>` in the
  ledger), and the website sends `web-rev:<uuid>` to `_admin_reverse`. The
  bot's keys (`recog:`, `award:`) never collide with them.
- **Body changes, same signatures and grants.** `shift_quest_data_request`
  keeps one open request per kind per member and returns it on a second
  click, so staff get one alert. The note is checked first (a correction
  still needs one), and a new note is added to the open request, separated
  by `---`, and audited as `data_request_<kind>_more`; the same note twice
  adds nothing, and notes that no longer fit in 1000 characters are
  `text_too_long`. `shift_quest_help_queue` leaves out, and
  `shift_quest_help_update` refuses to claim or resolve
  (`help_conflict`, with its own words in `errors.ts` and the bot's
  `ERRORS`), a help request from the reviewer's own team, now
  or before (`shift_quest__help_conflicted`, the review rule); releasing stays
  open. `shift_quest_contribution_respond`: when the last pending teammate
  answers on an approved submission whose award waited for them
  (`contributions_pending`), the award is issued then, as the approving
  reviewer, in the approval's lock order, and audited as
  `award_after_contributions`; another reason (no team split, awards paused)
  is recorded on the quest as a staff retry would.
- **Stays in Discord or the bot.** The raw Discord-id functions
  (`_admin_set`, `_admin_role`, `_admin_recognize`, `_admin_staff_award`,
  `_admin_ledger`, `_admin_consent_reset`, `_share_create`,
  `_project_invite`), `_admin_status` (it carries channel and role ids; the
  website reads `_admin_web_status`), the outbox and reminders, the live and digest posts,
  voice presence, the campfire rounds and `_bootstrap_admin`. Dropped student
  flows are not granted: ownership ticking (`_ownership_set`),
  `_project_select`, `_project_leave`, `_set_state`, `_update`, `_appeal`,
  `_withdraw`, `_progress_list`, `_progress_edit` and squads.
- **The bot keeps every function it had**, so both work during the move. A
  later migration revokes the moved ones from the bot once it only notifies;
  it must move them into `run-local.sh`'s website-only list and `db_rules.ts`
  in the same change. Any migration that repeats the bot's grant loop must
  keep excluding the website-only wrappers above.

Apply with `supabase db push` before any website page that calls these
deploys, then run the runbook checks. Tested in
`supabase/tests/shift_quests/web_everything.ts` (every wrapper as
`shift_quest_web`) and the allowlists in `web_board.ts` and `web_canvas.ts`.

### Plaza visitors (schema 18)

`20261118110000_shift_quest_island_visitors.sql` adds website-only
`shift_quest_island_visitors(actor)`: `{count, team}`, how many members have a
check-in (a `tap`) on today's Bangkok date, and how many of the caller's
active teammates on their current project did, the caller left out. Two
integers, never an id, name, project or time; same gate as
`shift_quest_campfire`; erased members never count. Schema 16 is #324's
(`20261118090000_shift_quest_tree_grew_post.sql`) and 17 is #321's
(`20261118100000_shift_quest_web_everything.sql`): apply those first, so the
version only goes up. The plan is in
[`docs/designs/shift-island-plaza-visitors.md`](../designs/shift-island-plaza-visitors.md).
Tested in `supabase/tests/shift_quests/visitors.ts`.

### Nightly island news (schema 19)

`20261118130000_shift_quest_island_news_daily.sql` adds the nightly card the
bot posts at 20:00 Bangkok in the news channel (`/admin channel kind:news`, a
text or announcement channel; `settings.news_channel_id`). One card a night:
the night island picture (the live post's outsider view), island-wide totals
over 20:00 the day before to 20:00 (`shift_quest__news_totals`: members who
checked in, quests approved, tree stages grown, campfire rounds started with
an intention; people counts of 1 or 2 show without a number, and the round
count shows only once 3 or more people made the rounds (`rounders`); **round
counts only, never minutes**), the Demo Day countdown, a lore line and link
buttons. When a team passes `shift_quest__digest_eligible`, the same card
carries its AI line (`shift_quest__news_ai`). Approvals and growth count
every team while sharing is on and name-visible teams only while it is off.
The bot-only `shift_quest_news_post_next`, `_claim`, `_mark` and
`_post_current` keep it to one message per Bangkok day (claim, send,
compare-and-set mark; a new card only before 22:30, a stale claim recovered
until midnight, never a catch-up) and re-check the AI lines for 7 days, by
edit. The totals freeze at claim time. While a news channel is set,
`shift_quest_digest_post_next` answers null, so the AI news appears only in
the card. `/admin island` gains `today_summaries` (teams with an AI summary
stored today). Never crossposted, never a DM, never a ping. The bot needs
View Channel, Send Messages, Attach Files and Read Message History there;
students need View Channel and Read Message History (without it they see only
what is posted while they have the channel open).
Decisions and copy:
[`docs/designs/shift-island-daily-news.md`](../designs/shift-island-daily-news.md).
Tested in `supabase/tests/shift_quests/news.ts` and
`bot/src/quests/__tests__/news.test.ts`.

### A missed night: the staff note (schema 20)

`20261118140000_shift_quest_island_news_missed.sql` adds the bot-only
`shift_quest_enqueue_news_missed()`, which the nightly news check calls every
5 minutes after its own try at tonight's card, and the helper
`shift_quest__news_missed(now)` (no login runs it). When a news channel and a
staff channel are set, it is 22:30 to midnight Bangkok, no card is recorded
for the day and no other bot process is sending one (no claim under 2
minutes old: a failed send keeps its claim and is claimed again every 15 to
20 minutes until midnight, just before the bot's own check), and the news
channel was not set or changed from 22:24 that night (one 5-minute tick
before 22:30, and a margin), it queues one
outbox row for the staff channel slot: kind `news_missed`, params `{day}`,
dedupe key `news_missed:<day>`, so at most one note per Bangkok day across
restarts and bot processes. No student data, never a student channel. The
outbox delivers it like every staff post, by about 22:40: tonight's card did
not post, check the bot's View Channel and Send Messages in the news channel,
else ask whoever runs the bot for its `nightly island news` log lines (the
bot offline at 20:00); fixed before midnight, the stale retries may still
post tonight's card. The bot
renders the kind from the deploy before this file (an older bot fails an
unknown kind permanently), so deploy the bot first, then apply this file;
below schema 20 the bot reads the version again on each check, so no restart
is needed. Tested in `supabase/tests/shift_quests/news_missed.ts`,
`bot/src/quests/__tests__/news.test.ts` and `outbox.test.ts`.

### The campfire call and the evening guest (schema 21)

`20261118150000_shift_quest_campfire_call.sql` (not applied yet) adds the
call the bot posts every day at 18:50 Bangkok in the news channel
(`bot/src/quests/call.ts`), while `/admin feature campfire_call` is on (the
default), a news and a coworking channel are set, and no SHIFT cohort round
is in session (`cohortWeek`, from `lib/shift/voiceWindow.ts`
`roundsInSession`: shift-voice counts voice time in every channel then, so
the bot sends no call, makes no drop and edits the latest call into the
paused note): the fire lights at 19:00, a live countdown, a floored count of
who sits at the fire (everyone there, staff included, never a name) and a
button into the voice channel.
It pings the student roles (`settings.student_role_ids`, at most 5) once,
when it is first sent, while `/admin feature campfire_call_ping` is on (the
default): the send allows exactly those roles, never users, `@everyone` or
`@here`; edits allow nothing. It is edited through the evening (invite, lit
at 19:00, the guest at 19:25, embers at 21:00), at most once a minute and
only when its text changes, and the previous day's call (the bot's own) is
deleted once today's is recorded. One call a day without doubles:
`shift_quest_call_claim` and `_mark` on `shift_quest_call_posts`; due only
from 18:50 to 19:15 (a stale claim until 19:30), never a late one; after a
stale claim the bot looks for its own call (`CALL.dayLine`) and sends nothing
when it cannot read the channel, so nobody is pinged twice. Before sending,
the bot checks that students can see and join the voice channel and that it
can post in its chat. Below schema 21 the loop reads the version again on
every 30-second check.

During an active season an evening guest (boat, gull, fireflies, turtle, in a
fixed rotation by season day, `shift_quest__guest_of`) comes for the first
rest (19:25 to 19:30). On every check in that rest that can read the room,
the bot passes the Discord ids in the campfire voice room
(`campfire.present()`, the gateway voice cache, bots left out; empty when
nobody sits there) to `shift_quest_campfire_seen`: anyone there at any check
counts, so nobody is rewarded for sitting down first. The database links
them to started, non-staff members and their current teams and keeps one
row per team and night in `shift_quest_guest_drops` (no member, no time).
A check the bot sent in the rest still counts when it reaches the database
up to 15 seconds after 19:30, and the bot's first check from 19:30 passes
the room too when the database is not at 19:30 yet. The night records the
bot's latest check and whether it missed more than a minute of the rest
(`gap`); then 🎁 tells a team it never saw `unseen` (the bot could not see
the fire for a while), never `away`.
The bot's first check at or after 19:30 calls `shift_quest_campfire_drop`,
which settles the night once (a lock, `shift_quest_guest_nights.settled_at`):
each team seen gets one roll (`shift_quest__guest_drop_chance()`, 1 in 2),
however many teammates were there. A win is a one-option gift of one of the
guest's two looks the team does not have (`source drop:<day>`, `member_id`
null). Staff at the fire are the guest (founder decision, 2026-11-18): when
an admin or reviewer member is among the ids of any check of the rest, the
night's guest becomes `mentor` from that check on (never back), the call
and the round messages name them by display name ("คืนนี้ <name>
มาเป็นแขกที่กองไฟ", two at most), and the drop gives the 2 looks only staff
nights give (`leaf:ember`, `bloom:starlit`), by the same rules; staff never
win. `shift_quest_guest_nights.staff_names` keeps those names so edits and
a restart show the same guest. Earlier days' rows (and staff names) are deleted the next day (the bot's reads, every
presence check and drop call, and pg_cron's `shift_quest__voice_purge` every
5 minutes, so no bot is needed): no member, no Discord id, no presence
history. An approved erasure that leaves a team with no active member
deletes its rows and drop gifts (`shift_quest__island_erase`). The round
messages and the call always say how many teams got a look once the night
is settled (`shift_quest__guest_reveal`; a friendly line for none), never
which; 🎁 (`rd_guest`, `shift_quest_guest_status`) answers privately about
the presser's own team. The send carries a nonce Discord enforces, so a
retried POST never posts or pings twice. Switched off, the latest call is
edited once into a paused note. `/settings` explains how to stop the ping
only while the call pings (`shift_quest_call_pings`).
Round and quest gifts never offer guest looks. No coins, no stage, no
ledger. Design and the founder's decisions:
[`docs/designs/shift-island-campfire-call.md`](../designs/shift-island-campfire-call.md).
Tested in `supabase/tests/shift_quests/campfire_call.ts`,
`bot/src/quests/__tests__/call.test.ts` and `rounds.test.ts`.

### The deep fire (schema 22)

`20261120120000_shift_quest_deep_fire.sql` (not applied yet; after schema 21
and the bot deploy, on the founder's go) adds กองไฟโฟกัส: a voice room built
for one person to work alone, locked so nobody else can stay in it. Join to
create: staff set one voice channel inside a category as the lobby
(`/admin channel kind:deepfire`, `settings.deepfire_channel_id`); whoever
joins it gets a new voice channel of their own in the same category, named
"🔥 กองไฟโฟกัส" (never their name), and is moved in
(`bot/src/quests/deepfire.ts`). The room is deleted the moment it is empty;
joining the lobby while your room still stands moves you back into it. At
most 40 rooms at once; at the cap people stay in the lobby.

- **Locked but visible.** A room copies the lobby's role overwrites
  (`@everyone` included) with only View Channel kept, so everyone who can see
  the lobby sees the room and who sits in it: the rules card's "ไม่มีห้องลับ"
  stays true. Connect and the room's text chat (messages, threads, voice
  messages, polls, reactions) are denied to every role and to `@everyone`;
  the only member overwrites are the owner's and the bot's; user limit 1.
- **The bot is the lock.** Administrators, the server owner and moderators
  with Move Members get past overwrites, so on every voice update (straight
  away, never waiting behind a build or the heartbeat) and every reconcile
  the bot disconnects anyone in a room other than its owner and itself
  (other bots too), never moving them elsewhere. When Discord will not
  disconnect someone, the bot deletes the room, which disconnects everyone
  in it; it never moves an owner back into a room someone else is in. An
  adult and a student never stay alone in a locked room.
- **Fail closed.** Rooms are built only while the bot holds View Channel,
  Connect, Manage Channels and Move Members on the lobby and on its
  category, plus every permission a room sets on the category (Speak, Video,
  Use Voice Activity and the chat permissions), from the gateway cache
  (unknown is no). Otherwise nothing is built, the lobby is an ordinary
  shared voice channel, and the heartbeat says not ready; a Discord
  "missing permissions" makes the next heartbeat say not ready too. `/admin
  channel kind:deepfire` refuses the same cases, a lobby students cannot see
  and join (rooms copy its visibility), the campfire's coworking channel
  (and `kind:coworking` refuses the lobby), and a database below schema 22.
- **Nothing per person.** No table of rooms, no times, no member or Discord
  ids. The bot knows its rooms from the rooms themselves, in any category (a
  voice channel, never a lobby, user limit 1, a member overwrite for the bot
  allowing exactly View Channel, Connect, Manage Channels and Move Members,
  and `@everyone` denied Connect; the owner is the one other member
  overwrite allowing Connect), so a room stays guarded after the lobby moves,
  changes or is cleared, across restarts. It reconciles on ready, resume, a
  lobby change and every 5 minutes; the heartbeat runs beside that work,
  bounded, so a slow database never holds up the lock. The database keeps the lobby setting
  and one heartbeat row, `shift_quest_deepfire_state` (guild, lobby, ready,
  beat time; RLS on, no policies, service role only).
- **Silent.** No rounds, chimes, music or bot messages in a room, and the
  rooms never count for the evening guest. In SHIFT cohort weeks the
  separate shift-voice tracker records voice time in every channel, rooms
  included; the island's fine print says so only then (`cohortWeek`, from
  `roundsInSession`).
- **Functions.** Bot-only `shift_quest_deepfire_beat(guild, ready)` records
  the heartbeat and returns `{channel_id}` (a changed lobby tells the bot to
  switch). Website-only `shift_quest_deepfire(actor)` (same gate as
  `shift_quest_campfire`) returns `{channel_id, guild_id, live}`: `live`
  only when the lobby is set, the last beat named that lobby, said ready,
  and is under 3 minutes old. The bot re-reads the version every 60 seconds
  below 22, so it starts by itself after the migration.
- **On the island.** A small one-person fire on the grass off the plaza's
  front right, shown only while a lobby is set (`deepfireOf`, which fails
  soft: before the migration the place simply does not appear). Tapping it
  opens `DeepFireSheet`: one button, จุดไฟ, to the lobby in a new tab; drawn
  cold with the button greyed while the bot is not ready. No count, no
  names.

Design and decisions:
[`docs/designs/shift-island-deep-fire.md`](../designs/shift-island-deep-fire.md).
Tested in `supabase/tests/shift_quests/deepfire.ts`,
`bot/src/quests/__tests__/deepfire.test.ts`, `deepfire-state.test.ts` and
`lib/supabase/shift-quests/__tests__/deepfire.test.ts`.

### The come-back DM and the return card (schema 23)

`20261121090000_shift_quest_away.sql` (not applied yet; after schema 22, on
the founder's go) answers the founder's ask to find out why students go
quiet, with consent first. Safeguarding section 4
(`docs/project/PROJECTSEED-SAFEGUARDING.md`) forbids a bot DM that asks a
student anything or collects a reply, consent or not, so the DM is only a
pointer and the question is asked on the island. Code name `away` (`quiet`
already means a team hidden from the public view). Everything below is off
while `settings.away_enabled` is false, the default: no strip, no settings
line, no card, no DM. One exception: a student who said yes still sees the
settings line, which then offers only "off", so a yes can always be taken
back.

- **Consent first, on the island.** Once, a one-line strip in the team
  sheet (`components/shift/island/away/AwayStrip.tsx`, under the consent
  banner and only when that shows nothing) asks whether the bot may send
  one short DM after N days away, with two equal buttons, ส่งได้ and
  ไม่ต้อง. It shows to a student (no role) who has written at least one
  journal row and never chose (`away_dm` null); while it waits, the chip's
  lamp dot names it last. The choice can be changed in the island's ตั้งค่า
  fold ("DM ชวนกลับเกาะ", students only) and in Discord `/settings` (one line
  and one button; never asked counts as off, so Discord only offers "on").
  While the switch is off both show the line only to a student who said yes
  (`useAwayDm`, `awayLineShown` in `bot/src/quests/away.ts`), offering only
  "off".
  It is never asked in a DM. `shift_quest_away_set(actor, on)` saves it
  (staff are `not_allowed`), audits `away_dm_on` or `away_dm_off`, and a no
  drops any come-back DM still queued.
- **The DM asks nothing.** Kind `away`, params `{}`: a title, one line, the
  note that it was sent because they turned it on (off in settings) and the
  usual "the bot does not read or answer private messages" line, plus one
  Link button to the island (`AWAY_DM` in `bot/src/quests/copy.ts`). No
  question, no day count, no project, no guilt words. Without an island
  address (`SHIFT_ISLAND_URL` or `NEXT_PUBLIC_SITE_URL`) it fails
  permanently and nothing is sent; it is never posted to a channel.
- **Who gets it, and when.** The bot calls `shift_quest_enqueue_away()`
  every minute from schema 23 (below it, it only reads the version again,
  so the migration is picked up without a restart). The database checks the
  switch, the hour (`away_hour`, 17 Bangkok by default, 9 to 19) and an
  active season (status active, today between its start and end) first,
  then queues one DM for each student who said yes, is onboarded, not
  erased and reachable on Discord, is neither resting (a paused quest and
  none active) nor waiting on a mentor (a quest of theirs, or a milestone
  quest of a team they are active on, submitted or appealed), has been away
  `away_after_days` or more (7 by default, 3 to 21; time on hold and the
  break between seasons never count, see Activity), has not
  answered the card for that stretch, and got no come-back DM in 14 days.
  The dedupe key `away:<member>:<last active day>` keeps it to one per
  stretch. At send time `shift_quest_outbox_claim` checks again (consent,
  the switch and season, a student, 09:00 to 19:59 Bangkok, still away on
  the same stretch (no write and no end of a hold since), not resting or
  waiting, no answer) and drops it as `opted_out` otherwise.
- **Activity** is the Bangkok day of the member's latest write: a journal
  row (a check-in tap or a note), a quest started, a submission, a work
  session started or ended (its intention and reflection), a help request,
  an evidence photo, a peer check; never before their onboarding day, nor
  before the day before the active season started (the break between seasons
  is never time away). The end of a hold starts a fresh stretch
  (`shift_quest__away_hold_end`): a decision on work they waited on
  (`submissions.decided_at`: a mentor's review or appeal decision, or a
  withdrawal, on their own quests and their active team's milestone quests)
  and a quest of theirs resumed or archived (the `quest_resume` and
  `quest_archive` audit rows: the end of a rest). So the days spent waiting
  on a mentor or resting never count as days away, and on the day a hold
  ends there is no card and no DM. Browsing, voice and the deep fire leave
  no record and do not count. It is computed when read; no history of days
  away is stored.
- **The return card.** When any student, DM or not, comes back after a
  stretch of N days or more, `shift_quest_away_state` names the stretch
  (`ask_return.gap_from`, the last active day before today) and the island
  opens `ReturnSheet` once on arrival, after the crossing and the story,
  unless something else was opened or tapped first (then it waits for the
  next page load). "ช่วยเราปรับเกาะหน่อย": six one-tap reasons (busy, stuck,
  unclear, team, island, break), an optional line of at most 140
  characters with the quest form's privacy hint and contact-details
  warning, the 1323 helpline, who reads the answers (including that an
  admin can see who wrote a line if worried about someone's safety, and that
  every look is recorded: never a promise of secrecy), and one Send.
  Closing it saves a skip, so it never reopens for that stretch. After
  Send, "stuck" offers the existing group help (`StuckSheet`), never a
  private adult reply; "island" links to the suggestions channel; "unclear"
  points to the next step; "break" points to ขอพัก where the screen has it
  (with a plot; without one it thanks and closes). An answer already kept
  from another tab (`{saved: false}`), or a refreshed page that no longer
  names the stretch, closes the card without a word and without a skip. A
  card passed before a claim stays passed on the claimed island (IslandApp
  holds the page's latch), and a quest the next-step card is still starting
  passes it too. Never shown to staff, to a student who is resting or
  waiting on a mentor (their own quest or their team's milestone), on the
  day a hold ends, or outside an active season that covers today.
  `shift_quest_away_answer(actor, gap_from, reason, line)` refuses a
  stretch that is not the one due (`not_found`, also outside a season),
  keeps only the first
  answer (`{saved: false}` after), records whether a come-back DM for that
  stretch was sent, and audits `away_answer` without the reason or text.
- **Who reads it.** Admins only, in the island's admin overview
  ("คนที่ห่างเกาะ", `AwayAdmin.tsx`) through `shift_quest_admin_away(actor)`: counts of
  consent, students away now (resting, waiting, other), DMs (queued, sent,
  unreachable, dropped) and answers by reason, each an integer or "1-2"
  when it is one or two, and the lines of the last 90 days grouped by
  Monday week, without names, member ids, plots or exact dates. Mentors
  (reviewers) are refused and never see answers, and nobody replies. Lines
  are cleared after 90 days by the bot's minute call. Only
  `shift_quest_admin_away_reveal(actor, answer)`, behind a confirm, shows
  who wrote a line still in the report, for a safeguarding concern; every
  reveal is audited (`away_reveal`, with the answer id).
- **The switch.** `/admin feature away` (`shift_quest__set_feature`,
  audited `settings_away`); `shift_quest_admin_status` reports
  `away_enabled`. The website's settings control does not take it: the
  switch stays in Discord. Keep it off until the new Thai copy (web and
  bot, all marked DRAFT) has had the three-model review.
- **Data rights.** `/data` exports `"away": {dm, decided_at, answers}` and
  the bot's `/data` card says what is kept; erasure deletes the answers and
  clears the choice; an admin's own reset clears theirs. The island notice
  gained a row for the come-back DM and the return answers (version
  `island-2026-11-21`; the bump asks nobody again and cancels no consent).
- **Grants.** The bot: `shift_quest_enqueue_away`, `_away_state` and
  `_away_set`. The website: `_away_state`, `_away_set`, `_away_answer`,
  `_admin_away` and `_admin_away_reveal`. The helpers
  (`shift_quest__away_*`): nobody. The answers table has RLS on, no
  policies and no Data API access. The website reads the state through
  `readAwayState` (`lib/supabase/shift-quests/away.ts`), which falls back to
  null (nothing shows) before the migration, logging the missing function
  once.

Design and decisions:
[`docs/designs/shift-island-away.md`](../designs/shift-island-away.md).
Tested in `supabase/tests/shift_quests/away.ts`,
`bot/src/quests/__tests__/away.test.ts` (with `outbox.test.ts`,
`student-cards.test.ts` and `admin.test.ts`),
`lib/supabase/shift-quests/__tests__/away.test.ts`, `away-actions.test.ts`,
and `components/shift/island/__tests__/away.test.tsx` and
`IslandApp.test.tsx`.

### Opens, today's line and the lanterns (no schema bump)

`20261130100000_shift_quest_island_daily.sql`, website-only. It does not
raise the schema version: the website reads every function softly.

- `shift_quest_island_opens` (RLS on, no policies): one row per member per
  Bangkok day the island page loaded, with `src` (`home`, `reminder`, `link`
  from `?src=`). `shift_quest_island_open(actor, src)` writes it; the page
  loader (`getIslandPage`) calls it through `next/server` `after`, so the
  page never waits on it.
- A daily line is a journal note with at least 10 characters of learned
  text (the roots rule). `shift_quest_island_daily(actor)` answers
  `{line_today, line_days, turnout}`. `shift_quest_day_gift(actor)` gives the
  team one gift per Bangkok day (source `day:<YYYY-MM-DD>`) through
  `shift_quest__gift_create`; it never changes a stage.
- Turnout: student-days with a daily line in the active season's current
  week (weeks counted back from demo day), target 32. The lanterns follow it
  (`LANTERNS_FOLLOW` in `lib/shift-island/festival.ts`; `"goal"` switches
  back).
- `shift_quest_admin_island_opens(actor, from, to)`: admins only, per day
  opened and wrote counts, and students with 4+ days. The admin overview
  shows the last 7 days.
- `shift_quest__line_days(member uuid) RETURNS integer`: distinct Bangkok
  days with a daily line, for other island rules to reuse.

Staff (any application role) and erased members never count. The next-step
card offers today's line while work waits on a mentor with nothing to start
meanwhile, and when nothing else is left; `/shift/island?do=today` opens it
directly. Tested in `supabase/tests/shift_quests/island_daily.ts`,
`lib/shift-island/__tests__/daily.test.ts`,
`lib/supabase/shift-quests/__tests__/daily.test.ts`,
`app/shift/island/__tests__/daily-actions.test.ts`,
`components/shift/island/__tests__/daily-line.test.tsx`, `nextStep.test.ts`
and `IslandApp.test.tsx`.

### คุยกับพี่: a mentor on demand (no schema bump)

`20261201220000_shift_quest_talk.sql` (Linear HAC-104). A student taps the
wood **คุยกับพี่** button at the top right of the island, picks
อัปเดตความคืบหน้า (`progress`) or ติด อยากคุย (`stuck`), and may add one
line. The mentors (app role `reviewer` or `admin`) get a card in the staff
channel that pings the reviewer role, with one button, **ไปเลย**. The first
mentor who taps it goes: the bot picks the emptiest work room under
"ทำงานด้วยกัน", or, while no work room exists, the campfire's voice channel
(the coworking channel, only when students can see and join it). The mentor
who tapped gets the room's link in a reply only they see (no DM), the card's
button turns into "<name> ไปแล้ว", and the community help channel gets the
room, tagging the student, and the teammates only while the team shows its
name. Nobody within 15 minutes: the help
channel says so in neutral words and the request stays in the mentors' help
queue. A request older than 3 hours can no longer be answered.

- **Off by default.** `/admin talk state:on` (or `/admin feature talk`)
  switches it on; `/admin talk from:HH:MM to:HH:MM` sets the hours (default
  19:00 to 22:00 Bangkok, within 08:00 to 23:00). `/admin talk` alone shows
  the switch, the hours, the last 7 days (asked, answered, answered late,
  missed, waiting, median minutes to ไปเลย), who answered the 10 newest
  requests and when, and what still blocks it (no staff or help channel, no
  reviewer role, no work room or campfire). `/admin status` adds a one-line
  count.
- **It is a help request.** Each ask files a normal
  `shift_quest_help_requests` row (visibility `mentors`) plus a
  `shift_quest_talk_requests` row (kind, status, who answered, when, the
  room; no text). It counts against the help caps, shows in `/review help`
  and the web help queue, and is claimed by the first ไปเลย. Consent is
  required when the island requires it (the answer is a public post naming
  the student). Talk rows are not in `/data` exports; erasure deletes them
  with the help request.
- **Website.** `shift_quest_talk_state(actor)` (null when off or for staff)
  and `shift_quest_talk_ask(actor, kind, summary, instance)`, website-only.
  The page reads the state softly as `page.talk`
  (`lib/supabase/shift-quests/talk.ts`, parser in `lib/shift-island/talk.ts`);
  no state, no button. `app/shift/island/talk-actions.ts` has `askToTalk`
  (the summary is the web's tag `คุยกับพี่ (<kind>)` plus the optional line,
  because the database needs a non-empty summary) and `readTalk` (never
  refreshes). The button opens the stuck sheet's talk mode
  (`components/shift/island/talk/`): the choice and the line, then waiting
  (asked again every 20 seconds while the sheet is open and the tab is
  visible), answered (the room's link, `campfireJoinUrl(null, room)`), or
  the neutral note when nobody came. Outside the hours it says when พี่ is
  around and shows the usual help form. Refusals: `talk_off`, `talk_closed`
  (both refresh the page), `talk_over` (a mentor's late tap).
- **Bot.** `talk.ts` renders the three outbox kinds (`talk_request`,
  `talk_answered`, `talk_missed`) and picks the room (`pickTalkRoom`);
  `handlers/talk.ts` has `tk_go` and `/admin talk`. The delivery loop runs
  `shift_quest_talk_sweep()` every minute.

Group voice only: never a DM between a mentor and a student, never a 1:1
call. Apply the migration with `supabase db push`, then deploy the bot,
before switching it on. Tested in `supabase/tests/shift_quests/talk.ts`,
`bot/src/quests/__tests__/talk.test.ts`, `lib/shift-island/__tests__/talk.test.ts`,
`lib/supabase/shift-quests/__tests__/talk.test.ts`,
`app/shift/island/__tests__/talk-actions.test.ts`,
`components/shift/island/__tests__/talk.test.tsx` and `IslandApp.test.tsx`.

## Admin: reset my own island (testing)

`20261115120000_shift_quest_admin_reset_self.sql` adds
`shift_quest_admin_reset_self(actor)`, website-only (`shift_quest_web` and
`service_role`; never the bot, `anon`, `authenticated` or `PUBLIC`). An admin
uses it from the island menu ("ทดสอบ (แอดมิน)", shown only when
`session.roles` holds `admin`) to replay onboarding and the quests from the
start. Anyone else gets `not_authorized`. It only touches the caller's rows:

- **Removed:** their quests and what hangs off them (submissions with their
  contributions, reviews, appeals), their help requests and shares, their
  own notices about those, their journal (taps, notes, the roots) and work
  sessions, and (schema 23) their return-card answers and come-back DM
  choice. Queued messages about them are set to `dropped` with
  `last_error = 'reset'`; sent ones stay.
- **Their current project, when they are its only active member:** they
  leave it, it is archived, its plot row is deleted (the slot is free), and
  its tree style, gifts, canvas link and ownership checks are cleared, so the
  island shows planting again (`{project: 'archived'}`).
- **Kept:** a project anyone else is still on, with its plot and tree, and
  the caller's approved quests on any project not being archived (a team's
  tree stage); the ledger (append-only), consent, season unlocks earned,
  recognitions, squads and the member row itself. Other members' rows are
  never written, except by the foreign keys' own `ON DELETE SET NULL` (a
  teammate's journal entry or help request that named a removed quest loses
  only the link).
- **Refused, nothing changed (`reset_blocked`):** a quest an award or
  reversal points at, or another member's follow-up quest built on one.

One audit row (`admin_reset_self`). The menu control then clears the
browser's island keys (`shift-island-story-v1`) and reloads. Tested in
`supabase/tests/shift_quests/reset.ts`.

### Project invitations on the island website

Students can open their character/project panel on `/shift/island`, select
**ชวนเพื่อน**, search by the name their friend uses on the island (at least two
characters), and send an invitation. Search returns at most 20 started students,
excluding staff, erased members, the caller, active teammates and pending
invitees. It returns only opaque member IDs and display names, with no Discord
IDs. A student must belong to the project to search or invite.

The friend accepts or declines under **คำชวนเข้าทีม** on the island. Invitations
appear in the claim panel for students without a plot and in the character panel
for students who already have one. Sending an invitation does not add a member;
acceptance uses the existing project response flow.

Migration `20261115144204_shift_quest_web_invites.sql` adds the two website-only
functions to the `shift_quest_web` allowlist. The invite function resolves the
opaque ID internally and reuses `shift_quest_project_invite`, including its inbox
notice and audit entry. Apply this migration before deploying the web flow.
