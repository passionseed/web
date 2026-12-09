# Elemental Demo Day RSVP: design

Date: 2026-12-09. Asked for by Angpao. Status: approved by Angpao on 9 Dec, with the rule that consent is a hand-drawn signature only.

## Why

27 Elemental teams are invited to the Demo Day on Sat 12 Dec 2026 at the CSII building, Chulalongkorn University (the list was chosen on 9 Dec from the qualifying pitch plus staff picks). Staff need, from every student on those teams, before Thu 10 Dec 21:00:

- whether they are coming, so staff know the headcount and can offer empty places to the next teams in line;
- a parent's consent, signed by hand, because the students are minors coming to an onsite event;
- the guests they want to bring (parents, teachers), so the guest list and name tags cover them;
- whether they need PassionSeed's invitation letter (หนังสือเชิญ) for their school, with the school name and their full Thai name, so staff can write the letters on Friday.

Students must first see the practical facts of the day.

## Goals

1. One form per student, reachable from the student's hackathon home (`/hackathon/elemental/home`) and from a link the Discord bot sends.
2. Shown only to members of invited teams. Staff control the invite list in the admin dashboard.
3. Info first, then: attending yes/no; if yes, parent consent with a drawn signature, guests (optional), letter request (optional).
4. Two ways for the parent to sign: on the student's phone (hand it over), or on their own phone from a private link the student shares.
5. A staff page in the admin dashboard (`/admin/hackathon/...`): the invite list, every invited student's answers, signatures, letter requests, guests, and a CSV for the letters.
6. The bot posts the form link in each invited team's channel, and on Thu 10 Dec 09:00 DMs every invited student who hasn't answered.

## Non-goals

- Generating the หนังสือเชิญ PDF. The form only collects what staff need to write it.
- Changing the existing hackathon parent consent (research consent, `parent_*` columns). Demo Day consent is separate.
- Email or SMS sending to parents. The student shares the link themselves (LINE, copy).
- Public guest sign-up changes beyond linking a guest to the student who invited them.

## Anti-goals (a failure even if it "works")

- A parent's signature or contact visible to anyone except admins (or the parent and the student while filling in).
- A student able to answer for someone else, or a parent link that works for another child.
- Anything that sends the same Discord message twice, or pings everyone (`@everyone`, role pings).
- A non-invited student seeing or submitting the form.

## What the student sees

Route: `/hackathon/elemental/demo-day` (signed in). Thai first, the house style of the Elemental pages (Trirong headings, `EL` colours, no em dashes, ค่ะ/นะคะ).

1. **Info (always shown first).** Copy from Angpao, 9 Dec:
   - วันเสาร์ที่ 12 ธ.ค. ที่ตึก CSII จุฬาฯ, with a "เปิดแผนที่" button to https://maps.app.goo.gl/1kKDiYk2h9Ph1VnH9
   - เริ่มงาน 13:00 น. มาเตรียมบูธได้ตั้งแต่ 11:00 น.
   - มีขนมและเครื่องดื่มให้ แต่อาหารมื้อหลักต้องเตรียมมาเองหรือหาซื้อเอง
   - ตอบภายในวันพฤหัสบดีที่ 10 ธ.ค. เวลา 21:00 น.
2. **จะมา Demo Day ไหม** yes / no. "No" saves and ends the form (they can change their answer until the deadline).
3. **Parent consent** (yes only). The consent text (draft below) and two buttons:
   - "ให้ผู้ปกครองเซ็นบนเครื่องนี้": the screen switches to the parent view: consent text, parent's name, relationship, a signature pad (finger or mouse), "ล้าง" and "ยืนยันลายเซ็น".
   - "ส่งลิงก์ให้ผู้ปกครอง": shows a private link with "แชร์" (Web Share, so LINE opens) and "คัดลอกลิงก์". The parent opens it, sees the same parent view, and signs. The student's form shows "รอผู้ปกครองเซ็น" until it is signed, then "ผู้ปกครองเซ็นแล้ว · <name> · <time>".
4. **ชวนใครมาด้วยไหม** (optional, up to 5): name, phone or email, relationship (ผู้ปกครอง, ครู, อื่นๆ + text).
5. **ต้องการหนังสือเชิญสำหรับโรงเรียนไหม** yes / no. If yes: school name, full Thai name (ชื่อ-นามสกุลภาษาไทย), both required.
6. **ส่ง** saves everything. The student can come back and edit until the deadline.

Sketch:

```
[Info card: date · CSII · map · 11:00 prep · 13:00 start · snacks yes, meals no · reply by Thu 21:00]
จะมา Demo Day ไหม   ( มา )  ( ไม่มา )
— ผู้ปกครองยินยอม —   [เซ็นบนเครื่องนี้]  [ส่งลิงก์ให้ผู้ปกครอง]   status: รอเซ็น / เซ็นแล้ว
— ชวนใครมาด้วย —      + เพิ่มคน (ชื่อ, เบอร์/อีเมล, ความสัมพันธ์)
— หนังสือเชิญ —       ( ต้องการ ) ( ไม่ต้องการ )  → โรงเรียน, ชื่อ-นามสกุลภาษาไทย
[ส่งคำตอบ]
```

### The signature must be drawn by hand (Angpao, 9 Dec)

Consent is only a signature the parent draws with a finger or mouse on the pad. There is no image upload, no file input, no typed signature, and no "approve" button or tick that counts as consent on its own. To make that hold on the server too:

- The browser sends the strokes (each stroke a list of points with x, y and time), never an image. The server rejects anything else.
- The server checks the strokes look drawn: at least 2 strokes or 60 points in all, a total ink length and a bounding box above a minimum (so a dot or a straight tap fails), and drawing time between 0.3 s and 5 min.
- The server renders the PNG from those strokes itself and stores both the PNG and the stroke JSON. The "ยืนยันลายเซ็น" button stays disabled until the pad has enough ink, and its label says the drawing is the consent.

### Consent text (Claude's draft; Angpao to approve the wording)

ข้าพเจ้า (ชื่อผู้ปกครอง) ในฐานะ (ความสัมพันธ์) ของ (ชื่อนักเรียนจากการสมัคร) อนุญาตให้นักเรียนเข้าร่วมงาน Demo Day ของ Elemental Hackathon วันเสาร์ที่ 12 ธันวาคม 2569 เวลา 11:00 ถึง 17:00 น. ณ ตึก CSII จุฬาลงกรณ์มหาวิทยาลัย และรับทราบว่าการเดินทางไปและกลับเป็นความรับผิดชอบของผู้ปกครองและนักเรียน

Plus one separate tick, not pre-ticked, given by the parent in the parent view (on the student's phone or by link): "ยินยอมให้ถ่ายภาพและวิดีโอนักเรียนในงานเพื่อใช้ในสื่อของ PassionSeed". It is saved with the signature (`parent_photo_ok`); the student's own save never changes it. Unticked or unsigned means the student gets the "ขอไม่ถ่ายภาพ" sticker, as for guests.

## Data

Additive, idempotent migration, RLS on, no grants to `anon`, `authenticated` or `elemental_bot` on tables (the bot reads only through `elemental_bot_*` SECURITY DEFINER functions), admin-only SELECT policies, like every `elemental_*` table. Writes go through server actions or API routes with the service role, after checking the signed-in user.

- `elemental_demo_day_invites`: `edition`, `team_id` (→ `elemental_teams.id`), `invited_at`, `invited_by` (admin user id), `revoked_at`. Unique (edition, team_id). An invite is live when `revoked_at` is null.
- `elemental_demo_day_rsvps`: one row per `registration_member_id` (unique), `edition`, `team_id` at the time of answering, `attending` boolean, `letter_wanted` boolean, `letter_school` text, `letter_full_name_th` text, `answered_at`, `updated_at`; parent: `parent_name`, `parent_relationship`, `parent_signed_at`, `parent_sign_mode` (`in_person` | `link`), `parent_signature_path`, `parent_signature_strokes` (jsonb), `parent_photo_ok`, `parent_ip`, `parent_user_agent`.
- The row is created as soon as the student answers "มา" or "ไม่มา" (that choice saves on its own, before the rest of the form), so the parent link works right after "มา" and the staff page shows the answer at once. The parent link only works while `attending` is true.
- **States** used by the home card, the reminder and the staff counts: *no answer* (no row), *not coming*, *coming, waiting for parent* (no `parent_signed_at`), *coming, signed* (done).
- Guests: add nullable `invited_by_member_id` and `relationship` to `elemental_demo_day_guests`, and insert the student's guests there with `guest_type` `family` or `school`, so the existing staff list, check-in and name-tag CSV include them. The existing unique email/phone per event stays; if a contact already exists, keep the existing row, don't fail the student's form, and show staff the link.
- Signatures: PNG in a new private bucket `hackathon-demo-day-signatures`, service role only, admins view through signed URLs (same pattern as `lib/supabase/hackathon-story-proofs.ts`).

### Who is "invited"

A student is invited when their registration is paid and their island team has a live invite. The island team is the one the bot and the island use: `elemental_members.team_id` for the member's row in edition `elemental-2026`. Only if the member has no `elemental_members` row (never linked Discord), fall back to `hackathon_event_registrations.team_id` → `elemental_teams.hackathon_team_id`. Never honour both, so a student who moved teams can't reach the form through their old team. The bot posts to the invited team's own channel.

### The parent link

A permalink per member, an HMAC of the member id with a Demo Day purpose string (same idea as `lib/hackathon/elemental/parent-link.ts`, different secret purpose so the two links can't be swapped). Opening it swaps the token for a short-lived httpOnly cookie and redirects, so the token never stays in the address bar (as `app/hackathon/elemental/parent/[token]/route.ts`). The parent page shows the student's name and team, the consent text and the signature pad, and nothing else from the student's form. Signing again replaces the earlier signature (latest wins, the time is shown).

## Staff page (admin dashboard)

`/admin/hackathon/demo-day` (admin only, a tab beside "Demo Day guests"):

- **Invites:** the list of invited teams (plot, team name, element), add a team by plot or name, revoke. A counter of invited teams.
- **Answers:** one row per invited student, grouped by team: attending (yes / no / no answer yet), parent signed (with a "view signature" link that opens a signed URL), photo ok, letter wanted with school and Thai name, number of guests, answered time, late if after the deadline.
- **Totals:** students coming, not coming, no answer; signatures missing among those coming; letters wanted.
- **CSV:** letters (school, full Thai name, team), with a byte-order mark and formula-safe cells as in the guest export.

## Discord bot

A new feature `bot/src/elemental/features/demoday.ts`, behind `ELEMENTAL_DEMO_DAY=on`, added to `registry.ts` and the pinned test list (AGENTS.md):

- **Team post:** once per invited team, a message in the team's channel with the form link and the deadline. Claimed in `elemental_posts` (kind `demo_day_invite`, key team id) so a restart never posts twice. No mentions beyond the team role already in the channel (`allowed_mentions: {parse: []}`).
- **Reminder DM:** on Thu 10 Dec from 09:00 Bangkok, a DM to each invited student who is *no answer* or *coming, waiting for parent*, with wording for each case, once per member (claim per member). If the feature is turned on after 09:00, it sends at once, but never after 20:00 on Thu 10 Dec. If DMs are closed, record failed and move on.
- The bot reads who to message through new `elemental_bot_demo_day_*` SECURITY DEFINER functions that return ids and channel ids only, never names or contacts.

## Home page

`lib/hackathon/elemental/home-phase.ts`: for an invited student, the next-step card is the Demo Day form until they have answered (and, if coming, until the parent has signed), then a small "ตอบแล้ว" card with a link to edit. Non-invited students see nothing new.

## Deadline

Thu 10 Dec 2026 21:00 Bangkok. After it, the form still saves but marks the answer late, and the page says to tell staff on Discord. (Claude's call: a hard lock would strand a student whose parent signs at 21:05.)

## Approaches considered

- **A. In the web app with the bot (chosen by Angpao, 9 Dec).** Everything private, tied to the right student, live counts for staff. About a day of work.
- **B. Add a signature to the existing parent consent.** Less code, but mixes Demo Day consent with the consent to join the hackathon.
- **C. Google Form.** Fast, but parents can't sign by link, nothing on the dashboard, the bot can't tell who answered, and personal data leaves our app.

## Decided by Angpao (9 Dec)

Per-student form with attendance yes/no; deadline Thu 10 Dec 21:00; approach A; the staff page in the admin dashboard; the info copy and the four sections as listed under "What the student sees". The invite list is the 27 teams chosen on 9 Dec, and Big agrees it replaces the 30 of 8 Dec (Angpao, 9 Dec).

## Claude's calls (Angpao can change them)

- One form per student; "no" skips the rest.
- Parent link shared by the student (Web Share / copy); no email or SMS.
- Up to 5 guests per student; they join the existing guest list.
- Photo consent as a separate, unticked box, given by the parent, not the student.
- The island team (`elemental_members`) decides who is invited; the registration's team only when there is no island row.
- Reminder DM goes to *no answer* and *coming, waiting for parent*; sent late if the bot starts after 09:00, never after 20:00 Thu.
- Build order if time is short: student form + parent signing + invite loading first, then the bot post and reminder, then the staff answers page and letters CSV.
- Late answers accepted and marked late.
- The route `/hackathon/elemental/demo-day` and `/admin/hackathon/demo-day`.
- The consent wording above.
- Signature images kept until 31 Mar 2027, then deleted (the same clean-up note style as the guest table).

## Left to the builder

The signature pad (a small pointer-events canvas, no new dependency unless one is clearly better), component structure, zod schemas, rate limits (reuse `lib/expert-interview/rate-limiter.ts`), exact column types, test layout, a `/demo` page with fake data for review without a login, and Thai copy review per AGENTS.md.

## Rollout

Target: a preview for Angpao on the evening of Wed 9 Dec, live by Thu 10 Dec morning so students have the day to answer. If it can't be live by Thu 12:00, Claude proposes moving the deadline to Fri 11 Dec 12:00 rather than squeezing students (Angpao decides).

1. Build on branch `feat/elemental-demo-day-rsvp`, tests, lint, build.
2. Preview on CSII staging with the demo page; Angpao reviews.
3. Migration pushed to production after Big's go (as for the guest table).
4. Staff load the 27 invited teams on the admin page.
5. Turn on `ELEMENTAL_DEMO_DAY=on` for the bot.


## Changes after the first build (Angpao, 9 Dec)

- One guest per student, not five.
- The question reads "สนใจมาเข้าร่วม Demo Day ไหม".
- The consent is a full agreement the parent reads and signs by hand: the day, travel, care, health and emergencies, photos and video, personal data, withdrawing. The parent gives an emergency phone. Signing by link stays. The wording is Claude's draft, for Angpao to approve.
- When a student asks for a letter, the letter is made on save: an official Thai letter, numbered from PS-ELM 027, drawn as an A4 PDF.
  - The bot DMs it to the student. Angpao chose a DM over the team channel, as a fourth exception to "the bot never DMs students".
  - Staff can download every letter on the admin page and send it themselves.
  - The signer is Big (Bunyasit Fang). Angpao is providing his signature, uploaded on the admin page; letters are held until it is there.
  - No PassionSeed address on the letter (Angpao). The letter carries the PassionSeed logo as a letterhead.
- The consent document is written as an official หนังสือให้ความยินยอม with the PassionSeed logo. The form is plain sections under thin rules, not boxes inside boxes.
- Letters go out as soon as they are issued and signed by staff, without waiting for the parent's signature (Angpao).
