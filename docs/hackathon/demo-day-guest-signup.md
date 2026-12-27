# Demo Day guest sign-up

Linear HAC-121. Guests of Demo Day (Sat 12 Dec 2026, 13:00 to 17:00, CSII building, Chulalongkorn University) sign up on a form first, so staff can print name tags and stickers and know who is in the room. The form and the confirmation show the date, time, room (CSII Networking Lounge, agreed 27 Nov), building and a Google Maps link, all from `ELEMENTAL.demoDay` in `components/hackathon/poster/elemental/facts.ts`.

## What guests see

`/hackathon/elemental/demo-day/guest`: public, no login, Thai first with English beside it, `noindex` (the link goes only to people the team invites).

Fields: name as it should appear on the tag, organisation (optional), guest type, email or phone (one is enough), the names of people coming along (up to 9, one tag each), a photo tick (default off; off means the "ขอไม่ถ่ายภาพ" sticker; the tick covers everyone in the party), and one optional line: who or what they would like to see.

After sending, a confirmation shows the date, time, room and map, an "add to Google Calendar" link and an .ics file (`/api/hackathon/elemental/demo-day/ics`, reminders a day and two hours before), and says to ask the coordinator who sent the link to correct a name or the party size. The form posts through the server action with `action=`, so it still POSTs (never a GET with details in the address bar) if the page has not finished loading.

## Guest type to tag colour

The printables use five colours: team, judge or problem owner, sponsor, staff, guest. The CSV column `tag_type` takes `team`, `judge_owner`, `sponsor`, `staff`, `guest`. Guests only ever map to three of them (`lib/hackathon/elemental/demo-day-guests.ts`):

| Guest type | `tag_type` |
|---|---|
| Judge; NGO or problem owner | `judge_owner` |
| Sponsor | `sponsor` |
| Press or creator, partner, CSII or university, school or teacher, parent or family, other | `guest` |

People who come with a guest get the same colour, organisation and photo choice as the guest. Team and staff tags are not made from this list.

## Table

`elemental_demo_day_guests` (migration `supabase/migrations/20261207140000_elemental_demo_day_guests.sql`, additive and idempotent). Only what the form asks, no student data: `full_name`, `organisation`, `guest_type`, `email`, `phone` (digits only, +66 written as 0), `companions text[]`, `photo_ok`, `wish`, `checked_in_at`.

- RLS on, no grants to `anon`, `authenticated` or `elemental_bot`, an admin-only SELECT policy, like every `elemental_*` table. The core security SQL test now expects 19 tables.
- Writes: the public server action (`app/hackathon/elemental/demo-day/guest/actions.ts`) validates, then inserts with the service role. It can only insert; it has no way to read.
- Reads and the check-in tick: only the admin page and the export route, after an admin check.
- One sign-up per contact: the email and the phone are each unique, so a second sign-up needs a different email and a different phone. A repeat contact gets the same "signed up" screen as a new one and nothing is overwritten, so the form never tells a stranger who is coming; the screen tells guests to ask the coordinator who sent the link if a name needs correcting.
- Spam: a hidden honeypot field (a bot that fills it gets a fake "sent" and nothing is saved) and a limit of 20 sign-ups per IP per hour (typos are answered first and do not use up the limit) (hashed key, shared limiter in `lib/expert-interview/rate-limiter.ts`; if the limiter is down the form fails closed).
- After the event, delete the rows: `delete from public.elemental_demo_day_guests where event_slug = 'elemental-2026';`

Until the migration is pushed to production the form answers "can't save yet" and the admin page says "Not set up yet". Pushing it (`supabase db push`) waits for Big's go.

## Staff list and export

`/admin/hackathon/guests` ("Demo Day guests" tab): counts by guest type, sign-ups, total heads, a search over name, organisation, contact and companions, a "checked in" tick per sign-up for the day, and the CSV button.

The CSV (`/api/admin/hackathon/guests/export`, admin only) has exactly these columns: `name, organisation, tag_type, no_photo`. One row per tag: the guest, then each companion. `no_photo` is `yes` when the sticker is needed. The file starts with a byte-order mark so Excel reads Thai; names starting with `=`, `+`, `-` or `@` are cleaned on the way in and again on export, so no cell opens as a formula.

To export for the print shop: sign in as an admin, open `/admin/hackathon/guests`, press "Export name-tag CSV". Names are filled in on Fri 11 Dec.

## How to test

```bash
pnpm exec jest --maxWorkers=2 demo-day-guests demo-day/guest admin/hackathon/guests
pnpm lint && pnpm build
```

The tests cover validation, the tag mapping, the CSV shape, the honeypot and rate limit, the access rules (a signed-out visitor can submit but the export answers 401, the check-in action requires an admin, and the migration text has no policy or grant for `anon`) and the migration's columns. There is no local database, so check the live flow on the CSII preview once the migration is applied: submit the form, see the row on the admin list, tick it, download the CSV.

## Emails and Discord

- A new sign-up posts a line to Discord #admin-chat (name, organisation, type, party size, the no-photo flag; never the contact or the wish). `DEMO_DAY_GUESTS_DISCORD_CHANNEL_ID` overrides the channel.
- A new sign-up with an email gets a confirmation email (`lib/hackathon/elemental/demo-day-guest-email.ts`): time, room, map and calendar links, replies to events@. It carries nothing the guest typed, and the table keeps one sign-up per address, so one address gets at most one confirmation. A repeat sign-up or a phone-only one gets none.
- The day before, staff run `pnpm elemental:demo-day-guest-reminder` (a dry run: counts only), then `pnpm elemental:demo-day-guest-reminder --send`. Running it twice the same day sends once (Resend idempotency key per row and date).
