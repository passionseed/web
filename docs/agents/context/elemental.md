# Elemental hackathon: code map

Read on `main`, 2026-12-06. [`docs/hackathon/hackathon-context.md`](../../hackathon/hackathon-context.md)
describes the earlier hackathon and has old paths; use this page for Elemental.

## Where things are

| What | Where |
|---|---|
| Student and public pages | `app/hackathon/elemental/` (home, lobby, guidebook, problems, qa, mentors, team-boards, owner, owner-kit, parent, ...) |
| Parent consent page and its server actions | `app/hackathon/elemental/parent/` (`actions.ts` logs with the tag `[elemental-parent]`) |
| "Find my registration" page | `app/hackathon/join/find/` |
| Discord link page | `app/hackathon/discord/` |
| Admin pages | `app/admin/hackathon/` (`before-start`, `elemental`, `participants`, `registrations`, `owners`, `mentors`) |
| Server logic | `lib/hackathon/` and `lib/hackathon/elemental/` (`board`, `canvas`, `core`, `island`, `web`) |
| Event dates and facts used by pages and posters | `components/hackathon/poster/elemental/facts.ts` |
| Discord bot | `bot/src/elemental/`; read "Elemental hackathon" in [`bot/README.md`](../../../bot/README.md) |
| Runbooks | [`docs/runbooks/elemental-island.md`](../../runbooks/elemental-island.md), `elemental-dry-run.md`, `elemental-owner-digest.md` |

## Tables

| Table | Holds |
|---|---|
| `hackathon_event_registrations` | one row per registration (team sign-up) |
| `hackathon_event_registration_members` | one row per person; the parent columns are here: `parent_email`, `parent_email_sent_at`, `parent_consented_at`, `parent_declined_at`, `parent_withdrawn_at`, `parent_token_hash`, `parent_token_expires_at`, `parent_offline_consent_*` |
| `hackathon_event_teams` | event teams |
| `elemental_teams`, `elemental_members`, `elemental_team_invites` | teams and members on the island and Discord side |
| `elemental_settings`, `elemental_editions` | settings and editions |
| `elemental_boards`, `elemental_canvas_links`, `elemental_claims` | team boards and claims |

Students are minors. Query totals, or one row for the person a ticket is
about, and never paste row data into a pull request, a doc or a public page.

## Scripts (`package.json`)

| Command | Env file it reads |
|---|---|
| `pnpm elemental:parent-reminder` | `.env.local` |
| `pnpm elemental:parent-address-nudge` | `.env.local` |
| `pnpm elemental:unpaid-reminder` | `.env.local` |
| `pnpm elemental:discord-nudge` | `.env.local` |
| `pnpm elemental:owner-kit` | `.env.production` |
| `pnpm elemental:owner-digest` | `.env.production` |
| `pnpm whiteboard:read <id>` | `.env.local` |

Every script that sends email or Discord messages needs a person's go first.
Run it in its dry-run mode and show the count before asking.

## Known traps (seen in threads, 4 to 6 Dec 2026)

- **Two accounts.** A student who registered by email and later signs in with
  Discord can end up with a second account that has no seat. Before changing
  data, look for both accounts for the same person.
- **A seat linked to the wrong Discord account** (a friend's). The fix was a
  data change plus a code change; search merged pull requests for "discord
  link" before writing a new fix.
- **A new parent link used to cancel the old one.** Links are now permanent
  (web PR #626). A ticket about an "expired" link after 6 Dec 2026 has
  another cause.
