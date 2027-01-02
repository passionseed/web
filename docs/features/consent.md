# Birth date and parent approval

Logging in, reading and clicking never ask. The first time a person writes,
uploads, shares, pays or talks to an AI, we ask once, over the page they are
on, and then carry on with what they were doing (PS-377).

| Part | File |
|---|---|
| Age rules (18 and under needs a parent) | `lib/profile-completion.ts` |
| What is missing, and saving the answer | `lib/consent/record.ts`, `app/api/consent/route.ts` |
| The check for API routes and server actions | `lib/consent/requireFeatureConsent.ts` |
| The browser side | `lib/consent/client.ts`, `components/consent/` |
| Thai copy | `lib/consent/copy.ts` |

## Adding a feature

1. Server: call `requireFeatureConsent(feature)` before reading the body or
   spending anything. Return `consent.response` (API, 403 `consent_required`) or
   `consent.refusal` (server action).
2. Browser: use `fetchWithConsent` or `withConsent`. They ask, then repeat the
   same call. If the server action throws instead, call `consentGiven` first.
3. Add the route to `lib/consent/__tests__/routes.test.ts`. `coverage.test.ts`
   fails for any new API route that writes and neither asks nor says why not.

Who is never asked: admins and instructors, and people with a hackathon
sign-up, which took its own parent approval. SHIFT, SHIFT High, hackathons and
whiteboards have their own consent steps and don't use this.

## Writes our server can't refuse

These still go from the browser straight to Supabase. The page asks first
(`requireConsentInBrowser`), but someone with a developer console could skip
it. Closing that needs a row-level security rule, so a migration:

- `north_stars`, `journey_projects`, `project_milestones`, `milestone_journals`,
  `project_paths`
- `projects`, `tags`, `mindmap_topics`, `mindmap_reflections`
- `assessment_submissions` (answers on a map)
- `community_posts`, `post_media`
- `public_profiles` and the `set_profile_visibility` function

These write from the browser and don't ask yet, because they are hosting tools
rather than a student's own work: `learning_maps`, `map_nodes`, `node_content`,
`node_assessments`, `quiz_questions` and `map_editors` (making or editing a
map), and `seed_rooms` and `seed_room_members` (opening a room).

## Open without an account

The expert interview, talent forms, TechSeed sign-up, app beta registration and
payment links take answers from people who are not signed in, so there is no
record to check. The community calendar follows the whiteboards.

## Clicks can't carry words

Routes that save a click or progress never ask, so they only store ids, codes,
dates and numbers (`lib/consent/picks.ts`). Quiz and checklist answers are kept
only when the activity really offers them (`lib/pathlab/picked-answers.ts`).
`clicks.test.ts` sends typed words to each of these routes and checks that none
are saved. A new one has to be added to `lib/consent/clickRoutes.fixtures.ts`.

## Changing a birth date

A birth date that says 18 or under isn't changed by the person themselves,
because the parent's approval rests on it. Our team fixes real mistakes. Only
`lib/consent/record.ts` and `/api/onboarding/complete` save birth dates, and
both follow `lib/consent/birthDate.ts`.
