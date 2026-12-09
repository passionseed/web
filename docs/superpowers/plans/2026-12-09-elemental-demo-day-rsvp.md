# Elemental Demo Day RSVP Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Invited Elemental students answer a Demo Day form (attending, hand-drawn parent consent, guests, school letter) from their home page or a bot link; staff see and manage it in the admin dashboard.

**Architecture:** Two additive migrations (data; bot functions). Pure rules in `lib/hackathon/elemental/demo-day-rsvp.ts`, database access in `lib/supabase/elemental-demo-day-rsvp.ts` (service role, after checking the signed-in user). Student page and parent page are server components with server actions; the signature pad is a client component that posts strokes, and the server renders the PNG with `sharp`. A new bot feature posts to team channels and sends Thursday reminders through SECURITY DEFINER functions.

**Tech Stack:** Next.js App Router (read `node_modules/next/dist/docs/` before code), Supabase (`utils/supabase/admin.ts`), zod 3, sharp, Jest, discord.js bot (`bot/src/elemental`).

**Spec:** `docs/superpowers/specs/2026-12-09-elemental-demo-day-rsvp-design.md`

## Global Constraints

- Edition `elemental-2026`, event slug `ELEMENTAL.slug`; Demo Day facts from `ELEMENTAL.demoDay` (`components/hackathon/poster/elemental/facts.ts`).
- Map link exactly `https://maps.app.goo.gl/1kKDiYk2h9Ph1VnH9`; booth prep from 11:00; start 13:00; snacks and drinks provided, meals not.
- Deadline `2026-12-10T21:00:00+07:00`; answers after it save with `late = true`.
- One paid registration = one student (all 502 paid sign-ups have `member_count = 1`); the student's member is position 1 of their paid registration.
- Invited = paid + island team (`elemental_members.team_id` by `registration_member_id`, fallback `registrations.team_id → elemental_teams.hackathon_team_id` only with no member row) has an invite with `revoked_at is null`.
- Consent is a hand-drawn signature only: strokes in, never an image; server checks ≥2 strokes or ≥60 points, ink length ≥ 150 px, bounding box ≥ 60×20 px on a 600×200 pad, drawing time 0.3 s to 5 min; server renders the PNG.
- Photo consent: separate tick in the parent view, not pre-ticked, stored as `parent_photo_ok`.
- Guests: max 5 per student; into `elemental_demo_day_guests` with `invited_by_member_id`, `relationship`; existing contact = keep existing row, no error.
- Every new `elemental_*` table: RLS on, `REVOKE ALL ... FROM PUBLIC, anon, authenticated, elemental_bot`, admin SELECT policy; bump the count in `supabase/tests/elemental/core/security.test.sql`.
- Thai copy: Thai first, ค่ะ/นะคะ, no em dashes, errors name `SHIFT_PAYMENT.lineId`. Never log names, contacts or ids.
- Bot: flag `ELEMENTAL_DEMO_DAY=<edition key>`; three edits (feature file, `registry.ts`, `__tests__/core.test.ts` list); `allowed_mentions: {parse: []}`; reminder from 2026-12-10 09:00 to 20:00 Bangkok.

## Review Focus

1. A student whose parent signs on the parent link after the student changes to "ไม่มา": the signature must be refused (link works only while attending). Test in Task 3.
2. Strokes payload that is huge or malformed (10 000 points, NaN, negative time): rejected before rendering. Test in Task 2.
3. Two students inviting the same teacher (same phone): the second form still saves; one guest row. Test in Task 3.
4. A student on a revoked team (invite revoked after they answered): the form shows "not invited" and saves are refused; staff page keeps their old answer marked revoked. Test in Task 3.
5. Parent link opened for child A, then child B in the same browser: A's page can't sign for B (form id bound to token, as `parent-session.ts`). Test in Task 5.

---

### Task 1: Data migration

**Files:**
- Create: `supabase/migrations/20261209120000_elemental_demo_day_rsvp.sql`
- Modify: `supabase/tests/elemental/core/security.test.sql` (table count +2)
- Test: `lib/supabase/__tests__/elemental-demo-day-rsvp-migration.test.ts`

**Interfaces — Produces:** tables `elemental_demo_day_invites (edition, team_id uuid → elemental_teams.id, invited_at, invited_by uuid, revoked_at, unique(edition, team_id))`, `elemental_demo_day_rsvps (id, edition, registration_member_id unique → hackathon_event_registration_members.id, registration_id, team_id, attending bool not null, late bool, letter_wanted bool, letter_school text ≤200, letter_full_name_th text ≤200, answered_at, updated_at, parent_name ≤120, parent_relationship ≤60, parent_signed_at, parent_sign_mode in ('in_person','link'), parent_signature_path, parent_signature_strokes jsonb, parent_photo_ok bool, parent_ip, parent_user_agent)`; columns `elemental_demo_day_guests.invited_by_member_id uuid null`, `.relationship text null`; private bucket `hackathon-demo-day-signatures` (insert into `storage.buckets` on conflict do nothing, `public=false`).

- [ ] Step 1: test reads the migration text and asserts: both `CREATE TABLE IF NOT EXISTS`, `ENABLE ROW LEVEL SECURITY` ×2, `REVOKE ALL ON TABLE public.elemental_demo_day_rsvps FROM PUBLIC, anon, authenticated, elemental_bot`, `ADD COLUMN IF NOT EXISTS invited_by_member_id`, `'hackathon-demo-day-signatures'`, and no `GRANT` to `anon`/`authenticated`.
- [ ] Step 2: run `pnpm exec jest --no-watchman elemental-demo-day-rsvp-migration` → FAIL.
- [ ] Step 3: write the migration (pattern: `20261208010000_elemental_voice_notice_dm.sql`, `20261207140000_elemental_demo_day_guests.sql`).
- [ ] Step 4: test passes; `pnpm exec tsx scripts/elemental-sql-check.ts` passes if a local Postgres is available (say so if not).
- [ ] Step 5: commit `feat(elemental): Demo Day RSVP tables`.

### Task 2: Pure rules

**Files:** Create `lib/hackathon/elemental/demo-day-rsvp.ts`, test `lib/hackathon/elemental/__tests__/demo-day-rsvp.test.ts`.

**Interfaces — Produces:**
- `DEMO_DAY = { mapUrl, prepFrom: "11:00", startAt: "13:00", deadline: Date, maxGuests: 5 }` and `DEMO_DAY_INFO_TH: string[]` (the four info lines of the spec).
- `type Stroke = { x: number; y: number; t: number }[]`; `validateStrokes(input: unknown): { ok: true; strokes: Stroke[] } | { ok: false; reason: "shape" | "too_little" | "too_fast" | "too_slow" }` (pad 600×200; max 40 strokes, 4000 points).
- `strokesToSvg(strokes: Stroke[]): string` (600×200, black 3px round lines, white background).
- `rsvpFormSchema` (zod): `{ letterWanted: boolean, letterSchool?: string, letterFullNameTh?: string, guests: { name, contact, relationship: "parent"|"teacher"|"other", relationshipOther? }[] ≤5 }` with letter fields required when `letterWanted`.
- `parentSignSchema`: `{ parentName 1..120, relationship 1..60, photoOk: boolean, strokes: unknown }`.
- `type RsvpState = "none" | "not_coming" | "waiting_parent" | "done"`; `rsvpState(row: { attending: boolean; parent_signed_at: string | null } | null): RsvpState`.
- `isLate(now: Date): boolean`.

- [ ] Step 1: tests: a two-stroke 80-point signature passes; one tap (1 stroke, 3 points) → `too_little`; 4001 points → `shape`; NaN coordinate → `shape`; 0.1 s → `too_fast`; letter wanted without school fails schema; 6 guests fails; `rsvpState` four cases; `isLate` at 20:59 and 21:01 Bangkok on 10 Dec; `strokesToSvg` output starts with `<svg` and contains one `<path` per stroke.
- [ ] Step 2: run → FAIL. Step 3: implement. Step 4: run → PASS. Step 5: commit.

### Task 3: Database access

**Files:** Create `lib/supabase/elemental-demo-day-rsvp.ts`, `lib/hackathon/elemental/demo-day-parent-link.ts`; tests `lib/supabase/__tests__/elemental-demo-day-rsvp.test.ts` (mock `createAdminClient` as other `lib/supabase/__tests__` do).

**Interfaces — Produces:**
- `demoDayParentToken(memberId: string, key?: string): string` (HMAC label `elemental-demo-day-parent:v1`, like `parent-link.ts`).
- `type InvitedStudent = { registrationId, memberId, fullName, nickname, teamId, teamName, element, plot }`.
- `findInvitedStudent(user: User): Promise<InvitedStudent | null>`.
- `loadRsvp(memberId): Promise<RsvpRow | null>`.
- `saveAttendance(student, attending: boolean, now = new Date()): Promise<void>` (upsert; `late` from `isLate`).
- `saveRsvpDetails(student, input: RsvpForm): Promise<{ guestsSaved: number }>` (refuses unless attending; guests upsert-or-keep by email/phone).
- `saveParentSignature(memberId, input: { parentName, relationship, photoOk, strokes: Stroke[], mode, ip, userAgent }): Promise<"ok" | "not_attending" | "not_invited">` (renders PNG with `sharp(Buffer.from(svg)).png()`, uploads `<edition>/<memberId>.png` with upsert, then updates the row).
- `findByParentToken(token): Promise<{ student: InvitedStudent; rsvp: RsvpRow | null } | null>` (scans invited members' tokens with `timingSafeEqual`; 27 teams ≈ 120 members, fine).
- Admin: `listInvites()`, `inviteTeam(teamId, adminId)`, `revokeInvite(teamId)`, `listAnswersForAdmin(): Promise<AdminAnswer[]>`, `signatureSignedUrl(memberId): Promise<string | null>` (5 min), `lettersCsv(): Promise<string>` (BOM, formula-safe as the guest export).

- [ ] Steps: failing tests for Review Focus 1, 3, 4 and for "not invited user → null"; implement; pass; commit.

### Task 4: Student page

**Files:** Create `app/hackathon/elemental/demo-day/page.tsx`, `app/hackathon/elemental/demo-day/actions.ts`, `components/hackathon/elemental/demo-day-rsvp/{RsvpForm.tsx,SignaturePad.tsx,ParentSignPanel.tsx,InfoCard.tsx,copy.ts}`, `app/hackathon/elemental/demo-day/demo/page.tsx` (fake data, `noindex`, no saving).

**Interfaces — Consumes:** Task 2 and 3. **Produces:** server actions `chooseAttendance(formData)`, `saveDetails(formData)`, `signHere(formData)` (mode `in_person`), each re-checking `findInvitedStudent(user)`.

- `SignaturePad`: pointer events on a 600×200 canvas scaled to width; records strokes `{x,y,t}`; "ล้าง"; submit disabled until the client copy of `validateStrokes` passes; posts strokes JSON in a hidden field. No file input anywhere.
- Signed-out → sign-in prompt like `HomeSignedOut`; not invited → short "ยังไม่มีคำเชิญ" page.
- [ ] Steps: component test for SignaturePad (no `input[type=file]`, button disabled with no strokes); page renders demo; commit.

### Task 5: Parent link

**Files:** `app/hackathon/elemental/demo-day/parent/[token]/route.ts`, `app/hackathon/elemental/demo-day/parent/page.tsx`, `app/hackathon/elemental/demo-day/parent/actions.ts`; cookie helpers in `lib/hackathon/elemental/demo-day-parent-session.ts` (copy of `parent-session.ts` with path `/hackathon/elemental/demo-day/parent`, cookie `el_dd_parent`).

- The student's form shows the link `/hackathon/elemental/demo-day/parent/<token>` with Web Share and copy.
- Parent page shows the student's name and team, info lines, consent text, photo tick, name, relationship, pad; action `signByLink(formData)` with `formId` check (Review Focus 5).
- [ ] Steps: tests for formId mismatch refusal and dead token page; implement; commit.

### Task 6: Home card

**Files:** Modify `lib/hackathon/elemental/home-data.ts` (add `demoDay: { state: RsvpState } | null` to `HomeData` via `findInvitedStudent`), `lib/hackathon/elemental/home-facts.ts` (type), `components/hackathon/elemental/home/HomeView.tsx` (a `DemoDayCard` above the next-step card when `demoDay` is set: state copy + button to `/hackathon/elemental/demo-day`).

- Claude's call: a separate card, not a `NextStep` kind, because the hand-in step must stay the next step until Thu 23:00.
- [ ] Steps: test `loadHome` sets `demoDay` null for non-invited (existing home-data tests' mocks); implement; commit.

### Task 7: Admin page

**Files:** `app/admin/hackathon/demo-day/page.tsx`, `app/admin/hackathon/demo-day/actions.ts` (`inviteTeamAction`, `revokeInviteAction`, admin-checked), `components/admin/hackathon/elemental/DemoDayAnswers.tsx`, `app/api/admin/hackathon/demo-day/signature/[memberId]/route.ts` (admin → 302 to signed URL), `app/api/admin/hackathon/demo-day/letters/route.ts` (CSV); add the tab in `app/admin/hackathon/layout.tsx`.

- Invites: list with team name, plot, element; add by plot label (e.g. `fire-88`) or team name search; revoke.
- Answers and totals as in the spec; "late" and "revoked" badges.
- [ ] Steps: tests: export route 401 for non-admin; CSV columns `school,full_name_th,team,plot`; implement; commit.

### Task 8: Bot

**Files:** `supabase/migrations/20261209130000_elemental_demo_day_bot.sql`; `bot/src/elemental/features/demoday.ts`; `bot/src/elemental/copy/demoday.ts`; modify `bot/src/elemental/registry.ts`, `bot/src/elemental/__tests__/core.test.ts`; test `bot/src/elemental/__tests__/demoday.test.ts`.

**Interfaces — Produces (SQL, SECURITY DEFINER, granted to `elemental_bot`):**
- `elemental_bot_demo_day_team_posts_due(p_guild_id text) → table(team_id uuid, channel_id text)`; claim through `elemental_posts` with kind `demo_day_invite`, key team id (reuse the existing claim/sent functions if they fit; otherwise `elemental_bot_demo_day_post_claim/result`).
- `elemental_bot_demo_day_reminders_due(p_guild_id text) → table(discord_user_id text, state text)` (states `none`, `waiting_parent`; invited, live teams only).
- `elemental_bot_demo_day_dm_claim(p_guild_id, p_user_id) → text ('go'|'asked')` and `..._dm_result(p_guild_id, p_user_id, p_outcome)` on a new table `elemental_demo_day_dm_asks` (count +1 in security test).
- Feature: every 5 min, if `ELEMENTAL_DEMO_DAY` = the guild's edition: post due team messages; from 09:00 to 20:00 Bangkok on 2026-12-10, enqueue reminders in a queue like `NoticeDmQueue` (reuse `classifyDmError`).
- [ ] Steps: tests for the time window (08:59 no, 09:00 yes, 20:00 no), copy has no `@everyone`, registry list; implement; commit.

### Task 9: Verify and document

- [ ] `docs/hackathon/demo-day-rsvp.md` (what students and parents see, tables, how to load invites, flag, delete signatures after 31 Mar 2027).
- [ ] `pnpm lint && pnpm test --no-watchman && pnpm build`; check the `Tests:` line.
- [ ] `pnpm dev` and open `/hackathon/elemental/demo-day/demo` and the parent demo; screenshots for Angpao.
- [ ] Commit; push and open a draft PR only when Angpao says so.
