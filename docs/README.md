# PassionSeed Documentation

Documentation index. Files are organized by purpose, not by date.

---

## Core Docs (this directory)

| File | Purpose |
|------|---------|
| [STRATEGY.md](STRATEGY.md) | Comprehensive strategic summary, commercial engine & 6-month roadmap |
| [strategy/seo-aeo-next-gen-marketing.md](strategy/seo-aeo-next-gen-marketing.md) | SEO, AEO (Answer Engine Optimization) & Organic Viral Distribution Plan |
| [strategy/backlink-campus-distribution-playbook.md](strategy/backlink-campus-distribution-playbook.md) | Backlink outreach, Facebook communities & campus club playbook |
| [strategy/shift-seeding-trust-engine.md](strategy/shift-seeding-trust-engine.md) | SHIFT ฿1,999 Seeding & Trust Engine: Forum masterthreads, viral FB posts, video scripts & guarantee closing |
| [ui-design-system.md](ui-design-system.md) | The Dawn/Dusk design system spec — **read before touching UI** |
| [map_system_overview.md](map_system_overview.md) | Learning Map system overview |
| [map_creation_guideline.md](map_creation_guideline.md) | How to author learning maps |
| [pathlab-design-doctrine.md](pathlab-design-doctrine.md) | PathLab design principles |
| [npc-conversation-json-format.md](npc-conversation-json-format.md) | NPC conversation content format |
| [google-oauth-setup-guide.md](google-oauth-setup-guide.md) | Google OAuth setup |
| [setup-gemini-api.md](setup-gemini-api.md) | Gemini API setup |
| [brain-sync.md](brain-sync.md) | Brain sync: how merges to `main` update the company brain automatically |
| [meta-marketing-sync.md](meta-marketing-sync.md) | Meta marketing sync: daily Instagram insights and Meta Ads results, setup and backfill |
| [agents/README.md](agents/README.md) | Start page for AI agents: what to read and which first prompt to copy for a support ticket, a small change, a release or a child brief |

## 📁 `architecture/` — Design, Schema & System Architecture

| File | Purpose |
|------|---------|
| [DESIGN.md](architecture/DESIGN.md) | Design system: colors, typography, spacing, tokens |
| [system-prompt.md](architecture/system-prompt.md) | Supabase Auth SSR implementation rules |
| [gemini.md](architecture/gemini.md) | Supabase data access patterns & architecture standards |
| [map-db.md](architecture/map-db.md) | Learning Map database schema |
| [map-plan.md](architecture/map-plan.md) | Learning Map feature plan & core concepts |
| [classroom-system-plan.md](architecture/classroom-system-plan.md) | Classroom system implementation plan |
| [classroom_teams_design.md](architecture/classroom_teams_design.md) | Classroom teams schema design |
| [EXTERNAL_APP_INTEGRATION.md](architecture/EXTERNAL_APP_INTEGRATION.md) | Guide for building external apps that connect to PSeed |
| [MODULAR_REFACTORING.md](architecture/MODULAR_REFACTORING.md) | North Star wizard modular refactoring |
| [NORTH_STAR_ENHANCEMENTS.md](architecture/NORTH_STAR_ENHANCEMENTS.md) | North Star wizard enhancements guide |

## 📁 `features/` — Feature-Specific Documentation

| File | Purpose |
|------|---------|
| [END_NODE_FEATURE.md](features/END_NODE_FEATURE.md) | End Node completion tracking & congratulations modal |
| [IMPACT_PAGE_README.md](features/IMPACT_PAGE_README.md) | Impact landing page design documentation |
| [GROUP_INTEGRATION_GUIDE.md](features/GROUP_INTEGRATION_GUIDE.md) | Assignment Groups integration guide |
| [MAP_EDIT_SECURITY.md](features/MAP_EDIT_SECURITY.md) | Map editing authorization & security layers |
| [DIRECTION_FINDER_SETUP.md](features/DIRECTION_FINDER_SETUP.md) | Direction Finder background jobs *(deprecated)* |
| [walkthrough_floating_north_star.md](features/walkthrough_floating_north_star.md) | Floating North Star UI implementation |
| [PERFORMANCE.md](features/PERFORMANCE.md) | Performance optimizations: bundle, images, caching |
| [whiteboard.md](features/whiteboard.md) | Multiplayer whiteboard: sync, saving, sharing, authorship, reading boards for AI |
| [admin-console.md](features/admin-console.md) | Admin console: work queues, KPIs, activity, live counts, Cmd+K search, admin gates; recipes to add a queue, KPI or search entity |
| [shift-high-teams.md](features/shift-high-teams.md) | SHIFT High teams: invite links, the team's whiteboard, lasso answers per station, mentor approval that moves the ship, the black hole |
| [shift-high-quests.md](features/shift-high-quests.md) | SHIFT High quest bot on Discord: quests, journal, group help, review, Passioncoin, redemption; data, invariants, launch checklist |
| [elemental-owner-qa.md](features/elemental-owner-qa.md) | Elemental owner Q&A: session feed, Discord day list, link post, 5-minute reminder with poster (`ELEMENTAL_QA_STUDENT_REMINDER`), claim kinds, testing |

## 📁 `hackathon/` — Hackathon Documentation

| File | Purpose |
|------|---------|
| [hackathon-context.md](hackathon/hackathon-context.md) | Hackathon codebase overview & architecture |
| [elemental-speaker-sessions.md](hackathon/elemental-speaker-sessions.md) | Elemental speaker sessions: recordings and clips on Island learn and in Discord, and the view tracking (HAC-120) |
| [elemental-judge-desk.md](hackathon/elemental-judge-desk.md) | Elemental judge desk: scoring finalists in pitch order beside Google Meet, and the cognitive science behind its design |
| [TNDH-AI-Context.md](hackathon/TNDH-AI-Context.md) | The Next Decade Hackathon 2026 — comprehensive context |
| [hackathon-support-email-thai.md](hackathon/hackathon-support-email-thai.md) | Thai support email template for participants |
| [EPIC_SPRINT_README.md](hackathon/EPIC_SPRINT_README.md) | Epic Sprint report documentation |
| [GCP_AI_GUIDE.md](hackathon/GCP_AI_GUIDE.md) | How GCP AI (Vertex AI, Gemini) powers hackathon learning analytics and other AI features |

## 📁 `operations/` — Setup, Deployment & Maintenance

| File | Purpose |
|------|---------|
| [DEPLOYMENT_SETUP.md](operations/DEPLOYMENT_SETUP.md) | Vercel deployment optimization & resource limits |
| [shift-high-island-rollout.md](runbooks/shift-high-island-rollout.md) | SHIFT High island production rollout checklist: migrations, checks, role passwords, Vercel and bot env, Discord setup, smoke test, rollback |
| [B2_CORS_SETUP.md](operations/B2_CORS_SETUP.md) | Backblaze B2 CORS configuration |
| [DISCORD_BOT_SETUP.md](operations/DISCORD_BOT_SETUP.md) | Discord bot setup for mentor notifications |
| [../ops/integration-watch/README.md](../ops/integration-watch/README.md) | Instagram and LINE health alerts and the scheduled Meta backfill, run from the team server |
| [SHIFT_PARENT_CONSENT.md](operations/SHIFT_PARENT_CONSENT.md) | SHIFT PDPA parent consent: birth date, parent email link, paid lock, AI tracking tick |
| [CLEANUP_SUMMARY.md](operations/CLEANUP_SUMMARY.md) | Post-cleanup migration guide (test mode & cron removal) |
| [FIXES.md](operations/FIXES.md) | Direction Finder schema validation fixes |
| [DREAM_STATE_ANALYSIS.md](operations/DREAM_STATE_ANALYSIS.md) | 12-month roadmap gap analysis |
| [debug.md](operations/debug.md) | Browser console error logs *(raw debugging output)* |

## 📁 `testing/` — Testing Guides & QA

| File | Purpose |
|------|---------|
| [JOURNEY_MAP_TESTING.md](testing/JOURNEY_MAP_TESTING.md) | Journey Map feature testing guide |
| [TEST_END_NODE.md](testing/TEST_END_NODE.md) | End Node feature testing steps |
| [AI_QUIZ_GENERATION_PROMPT.md](testing/AI_QUIZ_GENERATION_PROMPT.md) | Quiz question generation prompt spec |
| [TESTING_CONCURRENT_JOBS.md](testing/TESTING_CONCURRENT_JOBS.md) | Concurrent job testing *(deprecated)* |
| [TEST_STATUS.md](testing/TEST_STATUS.md) | Test setup status *(deprecated)* |
| [QUICK_TEST_GUIDE.md](testing/QUICK_TEST_GUIDE.md) | Quick 10-user test *(deprecated)* |

---

## Moved out

Product strategy, business model, validation, Founder Institute, and dated
design/plan docs now live in the private
[passionseed/internal](https://github.com/passionseed/internal) repo.
The public safeguarding policy is at
[project/PROJECTSEED-SAFEGUARDING.md](project/PROJECTSEED-SAFEGUARDING.md)
(rendered live at [/projectseed/safeguarding](https://www.passionseed.org/projectseed/safeguarding)).

## Files in Repository Root

These files stay in the repository root because they are read by AI coding tools that look for them at the project root:

- `AGENTS.md` — rules for AI agents and contributors (the single source)
- `CLAUDE.md` — one line that points Claude Code at `AGENTS.md`
- `README.md` — Project overview & getting started
