# Known time-wasters

Seen in threads from 30 Nov to 6 Dec 2026. Each cost several threads the same
calls. Not all were re-checked against the code: confirm before relying on one,
and delete a line when it stops being true.

| Trap | What to do |
|---|---|
| A thread starts in the main checkout with no worktree | `scripts/worktree.sh new <branch>` first. Never edit `~/dev/passionseed/web` itself. |
| `pnpm install` fails in a new worktree on the package release-age policy (3 threads) | Don't change the policy. Ask the lead, or link `node_modules` from the main checkout for a docs-only or small change. |
| Type-checking the whole repo with `tsc` fails on old errors or runs out of memory (3 threads) | Don't try to fix it in your thread. Rely on `pnpm lint && pnpm test && pnpm build`, and say so in the pull request. |
| `grep --include=*.ts` fails in zsh with "no matches found" (2 threads) | Quote the pattern: `--include='*.ts'`, or use `git grep`. |
| A token in a local env file is stale and the API answers 401 (1 thread, a risk in 2 more) | Test the token with one cheap read call before building on it. Don't search the disk for another one: ask. |
| Files written to `/tmp` are gone later (2 threads, including a send log) | Write logs and briefs somewhere that lasts: the worktree (ignored folder), or a comment on the Linear issue. |
| An old, unmerged pull request looks like the fix (1 thread) | Check its state and date before building on it. |
| A CI test fails that your change did not touch (1 thread) | Re-run once. If it fails again, say which test and stop; don't edit it. |
| A date or deadline is copied into bot copy or a page | Import it from `components/hackathon/poster/elemental/facts.ts`. A copied deadline broke CI once. |
| Dictated words: "rfw", "Agatha" and similar | Say which reading you chose in your first reply. Don't guess a name silently. |
