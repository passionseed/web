# Release: what goes live, and how

The full runbook is [`docs/operations/DEPLOYMENT_SETUP.md`](../../operations/DEPLOYMENT_SETUP.md).
This page is the short version agents kept re-explaining.

| What | How it goes live | Needs a person's go |
|---|---|---|
| A preview of a pull request | Add the `csii-preview` label to a ready PR. It opens at `https://pr-<number>.passionseed.org` in about 15 minutes. Previews use placeholder backend settings: login and real data do not work there. | No |
| Staging | Merging to `main`. Live on staging about two minutes later. | Yes: "merge PR #N" |
| Production web | `ops/csii-web/vercel-release.sh <full 40-character SHA>` for a commit already on `origin/main` and reviewed on staging. `--check` first. | Yes |
| The Discord bot | `bot/deploy.sh <ssh-host>`; `--rollback` runs the previous image; `--print-plan` shows what it would do. Merging does not deploy the bot. | Yes |
| A database migration | `supabase db push`. It applies to production. Apply it before the code that needs it is released. | Yes |

**Merging is not releasing.** A merged fix is on staging only. Say this in the
handoff, with what still has to be released and by whom.

## One releaser at a time

Several threads released production on the same days in December, and more
than one found that another had already released. Before a release:

1. Run `ops/csii-web/vercel-release.sh --check <sha>`.
2. Ask the lead thread of the workstream whether a release is in progress.
3. After releasing, comment on the Linear issue: what SHA, when.

## Migration file names

Migration files are named `YYYYMMDDHHMMSS_name.sql` and two threads picking
names at the same time collided at least four times in December (two fixes
for the same bug got clashing versions, and a sync failed).

1. Just before you name a migration, `git fetch origin` and list the newest
   files in `supabase/migrations/` on `origin/main` and in open pull requests
   (`gh pr list --search "supabase/migrations" --state open`).
2. Use the current time for the version, not the next round number.
3. Before asking for the push, fetch again. If a newer version merged since,
   rename yours so it sorts last.
