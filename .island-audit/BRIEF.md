# Island one-more-week build: shared rules (read first)

Goal: SHIFT High Island Season 1 extended to 6 Dec 2026 (season row already updated in prod). Target: 8 of 16 students open the Island on 4+ of 7 days. Fixes must be ready for preview by 30 Nov evening, live 1 Dec. The same Island hosts the Elemental Hackathon 5-8 Dec.
Founder decisions (2026-11-29): daily Discord DM that states facts only, default on, one-tap opt-out ("A"); NO coins/shop this week; students pick what to build on their plot one piece at a time (not only trees); Island installable on the phone home screen. Prod settings already on: away_enabled (come-back DM + return card, kept), reminders_enabled.

Four agents work in parallel, each in its own worktree and branch off origin/proj/island-ux:
- entry  (web-island-entry, branch island-entry): getting in, clarity, install-to-home-screen
- data   (web-island-data, branch island-data): visit tracking, daily line + gift, lanterns, waiting dead end, ?do=today
- build  (web-island-build, branch island-build): build-what-you-want plot pieces
- social (web-island-social, branch island-social): reviewer alerts, daily fact DM, mentor-seen signal, peer check up front

## Hard rules
1. Read the repo's AGENTS.md and PRODUCT.md first. pnpm only. Run `pnpm install --frozen-lockfile` in your worktree if node_modules is missing.
2. NEVER write to production: no `supabase db push`, no apply_migration, no execute_sql writes, no Discord/bot sends, no deploys. Read-only SQL is fine (totals only, never student rows/names).
3. Migrations: new files only, additive and idempotent (IF NOT EXISTS, CREATE OR REPLACE), RLS on every new table, security-definer functions, and add any function the web calls to the shift_quest web allowlist the same way earlier island migrations do. Use only your assigned timestamp prefix: data 20261130100000+, build 20261130110000+, social 20261130120000+. Entry should not need a migration.
4. Students are minors. No student PII in code, fixtures, commits. No private 1:1 adult-student channel. Read docs/project/PROJECTSEED-SAFEGUARDING.md before touching DMs or anything social.
5. Copy: Thai first, short, no em dashes in user-facing text. Match the voice of existing strings in components/shift/island/**/copy.ts. List every NEW user-facing string in your final report (Thai + English meaning) so the founder can review it.
6. Stay in your lane. Shared hotspot files (components/shift/island/IslandApp.tsx, app/shift/island/page.tsx, nextStep.ts): keep edits there minimal (mount a component, add a param), so merges stay small. Put new UI in new files.
7. Do not duplicate branch feat/shift-island-auto-role (auto role grant) or feat/island-passionseed-merch; they exist elsewhere.
8. Commit small and often to YOUR branch. Do not push to proj/island-ux or main. Push your branch to origin when done.
9. Verify before finishing: `pnpm exec tsc --noEmit` (or the repo's typecheck script) clean for your files, existing island tests pass (`pnpm exec vitest run components/shift/island app/shift/island lib/shift-island bot/src/quests` as relevant), and add tests for new logic.
10. Final report (under 400 words): what you built (file list), migrations added (what they do), new strings, test results, anything left undone, and any prod setting/migration the founder must approve.
