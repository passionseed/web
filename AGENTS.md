# AGENTS.md

Rules for every AI agent (Claude Code, Codex, Cursor, and others) and every
person working in this repo. `CLAUDE.md` only points here; edit this file.

## What this repo is

The public Next.js app behind passionseed.org: learning maps (PathLab), SHIFT,
hackathons, classrooms, and admin tools. It is a public repository, so treat
everything you commit as published.

Where facts live:

| Need | Source |
|---|---|
| Company facts: programs, prices, numbers, team, decisions, who our customers are and the job they hire us for | [passionseed/company-brain](https://github.com/passionseed/company-brain) through the `company-brain` skill (missing? `npx skills add https://brain.passionseed.org -g`). Never hardcode a price or count from memory. |
| Product doctrine, audiences, tone | [`PRODUCT.md`](PRODUCT.md) |
| How the team builds product: the feature workflow, prompts, which skill fits | the internal `seedwork` skill (PassionSeed team; company-brain `private/seedwork`) |
| UI and animation rules | [`docs/ui-design-system.md`](docs/ui-design-system.md) |
| Feature specs and plans | `docs/` (see [`docs/README.md`](docs/README.md)) |
| Starting a thread: what to read for a support ticket, a small change, a release, a child brief | [`docs/agents/README.md`](docs/agents/README.md) |

## Making changes

`main` is protected. Merges update CSII staging, and production releases are explicit.
See the [deployment runbook](docs/operations/DEPLOYMENT_SETUP.md).

1. **Never push to `main`.** Create a branch (`fix/...`, `feat/...`, `docs/...`) and open a pull request.
   Write its description for a person reading on a phone, in the order of
   [`.github/pull_request_template.md`](.github/pull_request_template.md): a one-sentence **TL;DR**,
   before → after, a **Preview** with the preview link and a direct link to each changed page,
   why, what to look at closely, then everything else folded away. Say what changed for the
   person using it, not which files moved. No tool footer such as "Generated with Claude Code".
2. **CI must pass before merging.** The `build` check runs lint, tests, and `pnpm build`. Run `pnpm lint && pnpm test && pnpm build` locally before pushing.
3. **Check the CSII preview** for any UI change. Every PR from this repository gets one, drafts included, usually a few minutes after each push. A comment on the PR and its `CSII preview` check show its progress, and it opens at `https://pr-<number>.passionseed.org` (sign in with a `@passionseed.org` email). If the build fails, the comment shows the log; add the `csii-redeploy` label to retry without a new push.
4. **Squash-merge.** The branch is deleted automatically after merging.
5. **Admin bypass is for emergencies only** (production down). Open a follow-up pull request explaining the bypass.

CI builds with placeholder Supabase env vars, so the build must never depend on
reaching a real service at build or prerender time.

## Branches and worktrees

Several agents work in this repo at the same time. Each one works in its own
git worktree, so they never share a checkout or switch branches under each
other. `scripts/worktree.sh` does the routine parts.

**Starting work**

1. Never edit in the main checkout (`~/dev/passionseed/web`). It stays on `main` with no changes, and it is where the other worktrees link their env files from.
2. Start each task in a new worktree on a fresh branch from `origin/main`: `scripts/worktree.sh new feat/short-name`. This creates `../web-worktrees/feat-short-name`, leaves out the heavy media in `output/`, links the env files, and runs `pnpm install`.
3. A worktree made by a tool (T3 Code, `claude --worktree`, Superset) is fine. Run `scripts/worktree.sh setup` in it first, always: it slims the worktree, links the env files and installs packages.
4. Worktrees do not copy ignored files. `.env`, `.env.local` and `.env.production` are links to the main checkout's files, so never edit them from a worktree, and never commit them.
5. Name branches `feat/`, `fix/`, `docs/`, `chore/`, `perf/` or `proto/` plus a short slug. A multi-branch project uses one `proj/<name>` branch and merges its parts into it.

**Keeping worktrees small**

- Worktrees leave out the images and videos in `output/`, about 300 MB each. The files are still in git, so `git status` saying "You are in a sparse checkout" is normal. Do not commit them as deleted, and do not copy them in by hand.
- To look at one of those files, open it in the main checkout. To add or change some, run `scripts/worktree.sh full` first, then `scripts/worktree.sh slim` after you push.
- Install packages with `pnpm install` only. pnpm shares its files between worktrees, so an install takes almost no extra disk. npm makes a full copy of about 1.7 GB.

**While working**

6. Before you commit, run `git branch --show-current` and confirm it is your branch.
7. Push early and open a draft pull request on the first push, so nobody mistakes the branch for abandoned work.
8. One branch, one pull request. When a pull request is closed without merging, delete its branch the same day.

**Finishing**

9. After your pull request merges, run `scripts/worktree.sh done <branch>`. It removes the worktree and deletes the local branch, and it refuses if the branch is unmerged, the worktree has uncommitted changes, or a process is still running in it. GitHub deletes the remote branch on merge.
10. To drop unmerged work, archive it first: `scripts/worktree.sh done <branch> --force-archive` keeps the commits as tag `archive/<branch>`.
11. `scripts/worktree.sh sweep` lists merged branches and every worktree with its state. It changes nothing; use it to tidy up.

**Never**

- Delete a branch or worktree you did not create in this session without asking first.
- Remove a worktree that has uncommitted changes or a running process (`lsof -d cwd | grep <path>`).
- Delete a teammate's remote branch. Ask them on the pull request.
- Put worktrees inside the repo: Next.js, Jest and TypeScript would scan them.

## Commands

```bash
pnpm install
pnpm dev          # dev server on :3000, uses .env.local
pnpm dev:prod     # dev server against .env.production
pnpm lint
pnpm test         # Jest; pnpm test:watch for watch mode
pnpm build
supabase db push  # applies migrations to PRODUCTION, see below
```

## Hard rules

**Secrets and data.** Never hardcode keys, tokens, cookies, or connection
strings; read them from env vars and have scripts exit with a clear error when
one is missing. Never commit `.env*` files, cookie exports, MCP configs with
tokens, database dumps, confidential docs, or student PII. Audit staged changes
for secrets before every commit, and add any newly discovered sensitive pattern
to `.gitignore`.

**Auth.** Use `@supabase/ssr` only, with the `getAll()` / `setAll()` cookie
methods only. Never use individual cookie methods (`get`, `set`, `remove`) or
`@supabase/auth-helpers-nextjs`. Copy the clients in `utils/supabase/`
(`server.ts`, `client.ts`, `admin.ts`) instead of writing new ones. On the
server, check identity with `supabase.auth.getUser()`.

**Migrations.** There is no local database; migrations apply directly to
production, which is the first Postgres to parse them. Keep them additive and
idempotent (`ADD COLUMN IF NOT EXISTS`, nullable columns,
`CREATE INDEX IF NOT EXISTS`) and give every new table RLS policies.

**Safeguarding.** Students are minors. No feature may open private 1:1 channels
between adults and students; work happens in visible group spaces.

## Code map

- `app/`: App Router pages and `app/api/` route handlers. Fetch data in server components and pass it to client components as props; mutations go through API routes or server actions.
- `components/`: React components; `components/ui/` is shadcn/ui.
- `lib/supabase/`: all database access. Components never query Supabase directly.
- `utils/supabase/`: Supabase client setup. `proxy.ts` at the root (Next.js 16's middleware) refreshes sessions and guards routes through `utils/supabase/proxy.ts`.
- `supabase/migrations/`: schema migrations.
- `lib/supabase/__tests__/` and colocated `*.test.ts`: Jest tests.
- `components/whiteboard/` and `app/whiteboard/`: the multiplayer whiteboard. Read [`docs/features/whiteboard.md`](docs/features/whiteboard.md) first; `pnpm whiteboard:read <id>` prints a board as Markdown.
- `components/shift/island/`, `app/shift/island/`, `lib/supabase/shift-quests/` and `bot/src/quests/`: SHIFT High Island, the alumni quest game. Read [`components/shift/island/AGENTS.md`](components/shift/island/AGENTS.md) first.

Keep code modular: split large components and functions into small, named
pieces, and follow the patterns already in the neighbouring files.

## PathLab: maps and nodes are canonical

PathLab is a map of real work. New or changed PathLab content uses the
learning-map system:

- `learning_maps` for the map record and public metadata
- `map_nodes` for each learner action or decision
- `node_content` for instructions, media, and reference material
- `node_assessments` and `quiz_questions` for evidence and checks
- `node_paths` for prerequisites and progression
- `user_map_enrollments` and `student_node_progress` for enrollment and progress
- `app/map/[id]/page.tsx` and `components/map/MapViewer.tsx` for the learner view

Do not create new content in `seeds`, `paths`, `path_days`, `path_activities`,
or other seed/day tables. Existing rows there are compatibility data; inspect
real imports before touching them. If a generator emits `seed`, `path`, or
`days` fields, treat them as editorial grouping and save the result as map
nodes and node paths.

Before creating or publishing a short Micro PathLab, read
[`skills/create-micro-pathlab-map/SKILL.md`](skills/create-micro-pathlab-map/SKILL.md).

## UI and copy

Read [`docs/ui-design-system.md`](docs/ui-design-system.md) before building or
changing UI. The rules people most often break:

- Themes are **Dawn** (students) and **Dusk** (experts), not dark and light mode.
- Glow animations animate **clip-path, opacity, and filter together**. Hover-in uses keyframes that build gradually; hover-out snaps back with a short transition.
- Touch devices get `IntersectionObserver` + `@media (hover: none)` equivalents for every hover animation.
- Reuse `.ei-card` and `.ei-button-dusk` from `app/globals.css`; do not redefine them inline.
- Marketing pages use one `.pathlab-note` margin note per section: a short, warm aside, never on headings or body copy. Copy lives in the `NOTES` block of `lib/content/pathlab-page.ts`.

Before designing a bespoke poster or poster series, read
[`skills/key-art-poster/SKILL.md`](skills/key-art-poster/SKILL.md): one image,
one headline, readable labels, and the patterns that read as AI slop.

Copy rules (details in [`PRODUCT.md`](PRODUCT.md)):

- No em dashes in user-facing copy. Use a comma, a colon, or rewrite the sentence.
- Thai first for students, bilingual where it helps.
- Students are autonomous builders: never talk down, lecture, or use ed-tech jargon.
- Sell the outcome parents and students want (a real project and portfolio evidence), not the philosophy behind it.

Thai copy review: before shipping Thai marketing copy, have it checked by
several models, because each catches different problems. From a three-way
review of the awaken-grow carousel (October 2026):

| Reviewer | Use it for | Watch out for |
|---|---|---|
| Antigravity (Gemini) | Drafting and rewriting: the most natural, punchy Thai | Misses grammar slips; breaks house rules (wrote น้องๆ) |
| Cursor | Proofreading: the only one to catch missing particles and made-up words | Light on logic; stray non-Thai characters can leak into its output |
| Codex | Logic: ambiguous lines, terms that shift meaning, overclaims | Stiff, academic Thai; over-hedges until the hook is gone |

Lines that two or more reviewers flag are almost always real. Check every
suggestion against the copy rules above before applying it.

## Gotchas

- Adding an Elemental bot feature means three edits: the file in `bot/src/elemental/features/`, its line in `registry.ts` `FEATURES`, and the pinned list in `bot/src/elemental/__tests__/core.test.ts` ("the fixed feature list"), or that test fails.

- When both `Foo.tsx` and `Foo/index.tsx` exist, grep the import statements to find which one is live before editing, and ask if it is still unclear.
- `pnpm dev` always binds port 3000 (the script passes `-p 3000`, so `PORT` is ignored). A second worktree needs `pnpm exec next dev --turbopack -p <port>`.
- "No local database" does not mean migrations are untestable: Elemental SQL (`*elemental*.sql`) runs on a throwaway local Postgres with `ELEMENTAL_PG_BACKEND=local pnpm test:db:elemental <filter>`, which applies every Elemental migration twice and then runs `supabase/tests/elemental/**/*.test.sql`. `core/security.test.sql` counts Elemental tables, so a new `elemental_*` table must bump that count.
- If Jest aborts with a watchman `libfmt` dyld error, run it with `--no-watchman`.
- If `pnpm test` prints a watchman `dyld: Library not loaded` error and no `Tests:` line, it ran nothing and still exits 0. Run `pnpm test --no-watchman ...` and check the `Tests:` line before reporting a pass.
- A new `elemental_*` table must `REVOKE ALL ... FROM anon, authenticated` (Supabase grants them by default) and bump the table count in `supabase/tests/elemental/core/security.test.sql`, or CI's Elemental SQL check fails. Run it locally with `pnpm exec tsx scripts/elemental-sql-check.ts`.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
