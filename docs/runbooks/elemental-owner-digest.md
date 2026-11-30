# Elemental: team updates for problem owners

Every problem owner hears about the teams on their problem at least every two
days during the event (Fri 4 to Sat 12 Dec 2026):

- **Live, from Fri 4 Dec 19:00:** "ทีมที่ทำโจทย์ธาตุ… (Your teams)" on the
  owner home, `/hackathon/elemental/owner`. Before the opening it says when
  the teams arrive. Demo with made-up teams: `/hackathon/elemental/owner/demo`.
- **Email digest:** Sun 6, Tue 8, Thu 10 and Sat 12 Dec at 09:00 Bangkok.
- **Staff check:** `/admin/hackathon/owners/digests` lists each owner's last
  digest, days since, and who is past two days.

Code: `lib/hackathon/elemental/owner-feed.ts` (the privacy rule, in code),
`lib/supabase/elemental-owner-feed.ts` (the reads),
`lib/hackathon/elemental/owner-digest.ts` (dates and the email),
`scripts/elemental-owner-digest.ts` (drafts and sending).

## What owners see (the privacy rule)

Owners are adults outside PassionSeed; the students are mostly minors.

1. A team shows under its **board name** only (the name a member typed for the
   public board, rude-word checked), when staff haven't hidden it and it holds
   no contact. Otherwise **ทีมปริศนา XXXX**, a code hashed from the team id.
   Never the sign-up team name, the island project name, a nickname or a school.
2. Progress text is only the **"tried" and "changed"** fields of `/tester`
   entries from the last two days that staff haven't removed. The bot already
   shows these to staff and mentors (the element's mirror thread and the
   canvas board). Never "who" (it describes a person) and never "quote"
   (another person's words).
3. Each text is checked again with the island's PII filter (`piiKind`); a text
   that trips it is dropped.
4. Check-ins, hand-ins and mentor bookings show as facts only: a day, a yes, a
   time. No names, contacts, photos, Discord ids or handles, schools, booking
   notes, member lists or member counts.
5. Research consent never widens any of this; nothing here reads it.

The loader selects only the columns this rule lets through, and a test fails
if it ever selects `who`, `quote`, a name, a school or a Discord id.

## Digest mornings (6, 8, 10 and 12 Dec, 09:00)

Reads `.env.production` (production bucket and database).

1. Drafts first, any time that morning:

   ```bash
   pnpm elemental:owner-digest --date 2026-12-06
   ```

   Writes one HTML file per owner and an `index.html` under
   `drafts/elemental-owner-digests/2026-12-06/` (gitignored; the drafts hold
   student progress text, so never commit or forward them). Prints counts
   only. Open two or three and read them.

2. Send, **only with Big's go**, at or after 09:00:

   ```bash
   ELEMENTAL_OWNER_DIGEST_SEND=on pnpm elemental:owner-digest --send --date 2026-12-06
   ```

   It needs both the env flag and `--send`, refuses before 09:00 that day,
   skips owners who already got that day's digest (safe to run again), and
   records each sent digest as `elemental-owners/<org>/_digest/<date>.json`
   (counts only). Log it on the Linear issue.

3. Check `/admin/hackathon/owners/digests`: nobody should be past two days.

Who gets one: every owner with an element and a confirmation email, except
mentor-only sign-ups. One owner only: add `--org <slug>`. Made-up teams, no
database: `--demo`.

## Known limits

- Bookings are matched to a team through the booking's participant email and
  the Elemental sign-up with that contact email. A booking that doesn't match
  a team on the owner's element is counted as "อีก N นัดเป็นของทีมนอกรายการนี้".
- Hand-in counts the island's `handin_at` and, once PR #451's table exists, the
  web hand-in (`hackathon_event_handins`).
- Until the island migrations are applied, the section shows the pre-opening
  line and the server logs `[elemental owner feed] couldn't load` with the
  error code only.
