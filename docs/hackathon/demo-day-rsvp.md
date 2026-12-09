# Demo Day RSVP

Angpao, 2026-12-09. Design: [`docs/superpowers/specs/2026-12-09-elemental-demo-day-rsvp-design.md`](../superpowers/specs/2026-12-09-elemental-demo-day-rsvp-design.md).

Every student on a team invited to the Demo Day (Sat 12 Dec 2026, CSII building) answers a form by **Thu 10 Dec 21:00**. Later answers still save, marked late.

## What students see

`/hackathon/elemental/demo-day` (signed in; a card on `/hackathon/elemental/home` links to it). Students on teams that aren't invited see "ยังไม่มีคำเชิญ".

1. The day's facts: the map link, booth setup from 11:00, start at 13:00, snacks and drinks provided but no meals, the deadline.
2. Coming or not. This saves on its own. "Not coming" ends the form.
3. Parent consent: the parent **draws** a signature, either on the student's phone ("ให้ผู้ปกครองเซ็นบนเครื่องนี้") or on their own phone from a private link the student shares ("ส่งลิงก์ให้ผู้ปกครอง"). A separate photo tick is never pre-ticked.
4. Guests, optional, up to 5: name, phone or email, relationship. They go into the Demo Day guest list (`/admin/hackathon/guests`), so name tags and check-in include them. If a contact is already on the list, the existing row is kept.
5. The school invitation letter, optional: school name and full Thai name.

A look without logging in: `/hackathon/elemental/demo-day/demo` (nothing is saved).

## The signature is drawn by hand

Angpao's rule: consent is a signature drawn by hand, not an upload or a tick.

- The browser sends strokes (points with time), never an image. There is no file input.
- The server checks the strokes look drawn (`validateStrokes` in `lib/hackathon/elemental/demo-day-rsvp.ts`): at least 2 strokes or 60 points, enough ink and size on the pad, drawn over 0.3 s to 5 min.
- The server renders the PNG itself with `sharp` and stores it in the private bucket `hackathon-demo-day-signatures`, with the strokes, the signer's typed name and relationship, the time, the IP and the browser.

## The parent link

`/hackathon/elemental/demo-day/parent/<token>`: a permalink per student, an HMAC of the student's member id (`lib/hackathon/elemental/demo-day-parent-link.ts`). The first open swaps it for a one-hour httpOnly cookie and redirects, so the token never stays in the address bar. Each page is bound to the link it was opened from, so a parent with two children can't sign for the wrong one. The link works only while the student's answer is "coming".

## Staff

`/admin/hackathon/demo-day` ("Demo Day RSVP" tab):

- **Invite teams:** paste plot labels (`fire-88`, one per line or comma). Revoke a team with its button, and its students lose the form.
- **Totals and answers:** every invited student's state, the parent who signed (with a link to view the signature), the photo choice, the letter request and the number of guests.
- **Letters CSV:** `/api/admin/hackathon/demo-day/letters`, with the columns school, full Thai name, team and plot.

## Discord

`bot/src/elemental/features/demoday.ts`, off unless `ELEMENTAL_DEMO_DAY=elemental-2026`:

- **The invite:** one post per invited team in its own channel, with the form link, pinging that team's members.
- **The reminder:** on Thu 10 Dec between 09:00 and 20:00, one post per team pinging only the members who haven't finished (no answer, or coming without a parent's signature). It's posted in the channel, not by DM, because the bot never DMs students.

Each post is claimed in `elemental_posts` first, so a restart never posts twice.

## Data

The migrations are additive and idempotent. Pushing them to production waits for Big's go.

- `20261209120000_elemental_demo_day_rsvp.sql` adds:
  - `elemental_demo_day_invites` and `elemental_demo_day_rsvps` (RLS on, service role only, admin SELECT);
  - `invited_by_member_id` and `relationship` on `elemental_demo_day_guests`;
  - the private bucket.
- `20261209130000_elemental_demo_day_bot.sql` adds `elemental_bot_demo_day_teams(guild)`, which returns ids only.

**Retention:** delete the answers and the signatures after 31 Mar 2027:

```sql
delete from public.elemental_demo_day_rsvps where edition = 'elemental-2026';
```

Then empty the bucket `hackathon-demo-day-signatures`.

## Tests

```bash
pnpm exec jest --no-watchman --coverage=false demo-day elemental-demo-day demoday DemoDayCard
```
