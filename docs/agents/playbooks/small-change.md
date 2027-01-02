# Playbook: a small feature or fix

For a change one agent can finish in one thread. Bigger work follows the
feature workflow in the team's `seedwork` skill.

From 9 such threads on 2 to 5 Dec 2026: the ones that started from a brief
with a goal and a done-line needed no correction. The ones that started from
9 to 40 words needed up to 4 re-aims ("not X, do Y").

## Steps

1. **Say it back before any code**, in four lines: the outcome, what done
   looks like, what you'll leave alone, and any word you guessed. If the
   prompt doesn't say who it is for and when they meet it, ask that too.
2. **Check who else is on it.** Search open pull requests and the workstream's
   lead thread for the same area. Two threads fixed the same team-name bug at
   once in December. If a lead thread exists for the area, tell it what you
   are taking.
3. **Worktree.** `scripts/worktree.sh new <branch>`. Read
   [context/traps.md](../context/traps.md) if the install fails.
4. **Find the code from the map**, not by grep from the root:
   [context/elemental.md](../context/elemental.md).
5. **Build, with a test beside the code.** No migration unless the person
   agreed to one; if you need one, read "Migration file names" in
   [context/release.md](../context/release.md).
6. **Check:** `pnpm lint && pnpm test && pnpm build`.
7. **Pull request**, as a draft on the first push, in the shape of
   `.github/pull_request_template.md`. Add the `csii-preview` label when it
   is ready and link each changed page on `https://pr-<number>.passionseed.org`.
   Previews have no login or real data: for a signed-in page, attach
   screenshots or a short recording from the dev server instead.
8. **Hand off in one block:** PR link, head SHA, checks, and what still has to
   happen after merge (production release, bot deploy, migration), each with
   who does it. See [context/release.md](../context/release.md).

## Don't

- Merge, release, deploy the bot or push a migration without that exact go.
- Fix a second thing you noticed. Name it in the handoff.
- Send email or Discord messages to students as part of a change. That is a
  separate go, with the count.
