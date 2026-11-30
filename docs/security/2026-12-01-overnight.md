# Security pass, night of 30 Nov to 1 Dec 2026

A read-only review of production (schema, policies, functions, storage and auth
settings; row data only as counts), the API routes and server actions, secrets,
dependencies and response headers. Fixes ship as small pull requests; database
changes are migration files that still need `supabase db push`.

This repository is public, so items that stay open are described by area and
kind of fix only.

## Summary

| Severity | Found | Fixed in a PR | Needs db push | Open |
|---|---|---|---|---|
| Critical | 0 | 0 | 0 | 0 |
| High | 4 | 1 | 2 | 1 |
| Medium | 15 | 4 | 2 | 9 |
| Low | 13 | 2 | 0 | 11 |

## Findings

### High

| # | Area | Status |
|---|---|---|
| H1 | User profiles: some contact fields are readable more widely than needed. | Open, needs Big to schedule. Fix: read other users' profiles on the server and grant client roles only public columns (about 76 call sites). |
| H2 | App beta sign-up: a public server action could post arbitrary content to the team Discord. | Fixed in #478. |
| H3 | Mentor profiles: client roles had more access than the server-only mentor flows need. | Migration in #489, needs db push. **Merge before 3 Dec.** |
| H4 | Talent directory: contact columns readable beyond staff. | Migration in #490, needs db push. **Merge before 3 Dec.** |

### Medium

| # | Area | Status |
|---|---|---|
| M1 | Expert profiles: contact details and request metadata readable by client roles. | Migration in #480, needs db push after the code deploys. |
| M2 | Internal /ps projects: members, tasks and requests not limited to the team. | Migration in #479, needs db push. |
| M3 | Dependencies: image decoding (`sharp`, used on uploads) and test tooling advisories. | Fixed in #483. Three advisories have no fix inside the same major (listed in the PR); accepted for now. |
| M4 | No Content-Security-Policy. | Report-only policy in #481. Open until enforced. |
| M5 | Auth: turn on leaked-password protection. | Open, needs Big (dashboard toggle). |
| M6 | Postgres: a security patch release is pending. | Open, needs Big. Schedule after 3 Dec. |
| M7 | Learning maps and classroom assignments: completion should be decided on the server. | Open. Fix: a server endpoint decides completion from the node's assessment; the database then accepts graded statuses only from graders. |
| M8 | Elemental sign-up and slip upload: add abuse limits. | Open, Elemental lead. Recommend after 3 Dec. |
| M9 | Elemental problem-owner uploads: add review and limits. | Open, Elemental lead. |
| M10 | Elemental problem-owner email linking. | In progress in #471 (Elemental lead). |
| M11 | Legacy hackathon: mentor-to-team assignment rules. | Open, product decision. |
| M12 | SHIFT alumni board: what a member can do before approval. | Open, product decision (safeguarding). |
| M13 | AI features: no per-user cap on paid AI calls. | Fixed in #485. |
| M14 | Uploads: direct-to-storage links did not pin the approved file type. | Fixed in #487 (merge after 3 Dec, or after the owner-kit upload test). Also needs Big: a `nosniff` response-header rule on the CDN domain. |
| M15 | Auth: the redirect allow-list still lists legacy preview and development hosts. | Open, needs Big (dashboard): keep only current domains and the app schemes. |

### Low

| # | Area | Status |
|---|---|---|
| L1 | Legacy hackathon onboarding: return link not checked. | Fixed in #482, with a test that covers every return-destination parameter. |
| L2 | Badges: awarding should be decided on the server (cosmetic). | Open. Fix together with M7. |
| L3 | Feedback forms: narrow column access for the public form read. | Open. |
| L4 | Storage: remove write policies from an unused bucket. | Open. |
| L5 | File uploads: streamed upload read the whole body before checking its size; extension check is a blocklist. | Size check fixed in #488; extension allow-list open. |
| L6 | Database functions: 134 without a fixed `search_path`. All 33 functions callable without signing in were reviewed; none writes or exposes personal data. | Open, hygiene. |
| L7 | Auth: captcha and a shorter email code expiry. | Open, needs Big (dashboard). |
| L8 | Cron routes: constant-time secret compare. | Accepted. |
| L9 | Legacy hackathon password reset tokens: hash at rest. | Open. |
| L10 | Beta funnel tracking: write from the server only. | Open. |
| L11 | Parent consent for Island and SeedStack: how it is verified. | Open, product decision. |
| L12 | Public feedback form submissions: bind to the caller. | Open. |
| L13 | Legacy upload route: shared rate limit. | Open. |

### Resolved since earlier passes (verified on production)

- The mobile app's direct access to hackathon tables (inbox, submissions, members, reflections) is closed.
- Analytics materialized views are no longer readable by client roles; the remaining analytics views run with the caller's rights.
- Anonymous sign-ins are off.
- Every public table has row-level security on.

## Merge order

1. #483 dependencies (before Squad B's #476; both touch `pnpm-lock.yaml`).
2. #478, #481, #482, #485, #488 in any order. #487 after 3 Dec (or after its click test).
3. #480 code, deploy, then `supabase db push` for its migration.
4. #479, #489 and #490 (each: merge, then `supabase db push`). #489 and #490 should go before 3 Dec.

Each migration file ends with a read-only check to run after the push and a
commented rollback.
