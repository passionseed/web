# Elemental speaker sessions (HAC-120)

Each live session of the Elemental hackathon (December 2026) in one place: the
speaker, the full recording, the short clips and the Shorts playlist. Students
find them on Island learn, through the calendar, and in the Discord `learn`
channel. Every open is counted so staff can study what got watched.

## Where it shows

| Place | What | Code |
|---|---|---|
| `/hackathon/island/learn` | "คลิปย้อนหลังจากวิทยากร" under the lessons: one entry per session | `components/hackathon/elemental/sessions/SpeakerSessions.tsx` |
| `/hackathon/island` | The event board sheet (button ตารางงาน, or tap the plaza): the schedule, then the same list; opens count as `island` | `components/hackathon/elemental/island/IslandPanels.tsx` |
| `/hackathon/elemental/calendar` | "ดูย้อนหลัง" on a session's row, to its entry on Island learn (`?from=calendar`) | `app/hackathon/elemental/calendar/page.tsx` |
| Discord `learn` channel | One message per session, edited when links change | `bot/src/elemental/features/learn.ts` |
| `/admin/hackathon/elemental/sessions` | Staff fill missing links and see totals | `app/admin/hackathon/elemental/sessions/` |

The Island learn page and the calendar link both stay hidden until
`ELEMENTAL_LESSONS=on` (the learn page's existing switch).

## The registry

`lib/elemental/web/sessions.ts` seeds four sessions from facts already in
the repo:

| Session id | When | Speaker credit (source) | Clips (source) | Shorts |
|---|---|---|---|---|
| `research-2026-12-05` | ส. 5 ธ.ค. 10:00 | พี่เปา (`facts.ts` schedule) | 6 (guidebook `WORKSHOPS`) | none |
| `build-2026-12-05` | ส. 5 ธ.ค. 19:00 | เศรษฐ์ฐคุณ อมรรัตนศิริ (`facts.ts`) | 3 (guidebook) | none |
| `enlaw-2026-12-06` | อา. 6 ธ.ค. 10:30 | มูลนิธินิติธรรมสิ่งแวดล้อม (EnLAW) (guidebook) | 6 (guidebook) | `LESSON_GROUPS` playlist |
| `pitching-2026-12-07` | จ. 7 ธ.ค. 19:00 | DooDee Future (`facts.ts`, guidebook) | none yet | none |

No session has a full recording link yet. Staff fill empty slots at
`/admin/hackathon/elemental/sessions`. The saved values (table
`elemental_session_links`) override the seed field by field. An empty field
keeps the seed. In the clip box, `-` alone clears the clips. Links must be
https on YouTube or Google Drive. Never rename a session id once views exist.

## Tracked links

Every link, on the web and in Discord, is
`/hackathon/elemental/go/<session>/<link>?src=island|calendar|discord`
(`app/hackathon/elemental/go/[session]/[link]/route.ts`). `<link>` is `full`,
`shorts` or `clip-<n>`. The route looks the link up in the registry and
redirects (302) to that URL only. An unknown session or link, or an empty
slot, gets a 404, so the route is never an open redirect. It lives under
`/hackathon`, a public prefix, so a signed-out student coming from Discord
is not sent to sign in first.

## What is stored, and who can read it

Table `elemental_session_views` (migration
`20261207210000_elemental_session_views.sql`). It is written only by the web's
service role, through `elemental_session_view_record`:

- **Signed in:** one row per user, session, link and source. It holds the
  auth user id, the Elemental team id (the server resolves it from the
  Discord identity through `elemental_members`, never from the request), the
  edition, the target URL, first and last open, and an open count. A repeat
  within 30 seconds does not add to the count.
- **Signed out:** one row per daily visitor hash, session, link and source,
  with the same counts. The hash is an HMAC-SHA256 of the Bangkok day, the
  IP and the user agent, keyed by `ELEMENTAL_VIEW_SALT` (a random value used
  for nothing else, so the service role key never doubles as the key). Without
  it, signed-out opens are not stored at all. It changes every day and can't
  be reversed without the salt; rotate the salt after the event.
  The raw IP and user agent are never stored.
- **Watch progress:** not tracked. Links open YouTube in a new tab, so only
  the open is known.

Read access: admins only (RLS policy on `user_roles.role = 'admin'`). The
admin page shows totals only: opens, distinct students, distinct teams,
signed-out opens, and opens by source. Students never see anyone's views.

## Discord

See `bot/README.md` → Learning channel. In short: the feature is off unless
`ELEMENTAL_LEARN_CHANNEL` names the server, and a server with no `learn`
channel does nothing. It reads the web's feed
`/api/hackathon/elemental/sessions/feed` with `ELEMENTAL_QA_SECRET`. The feed
holds no target URLs. Each post is claimed with `elemental_bot_post_claim`
(kind `learn_session`) before it is sent.

## Before it goes live

1. Push the migration (`supabase db push`, needs Big's go). Until then the
   pages show the seed, the admin form can't save, and opens are not
   stored. The redirect still works.
2. Set `ELEMENTAL_VIEW_SALT` on the web (a random value used for nothing else) to count signed-out opens; unset, only signed-in opens are stored.
3. Add `learn` to the rehearsal server's `elemental_settings` channels, set
   `ELEMENTAL_LEARN_CHANNEL=elemental-dryrun` on the bot, and check the posts
   there. Only then add the event server's channel id and its edition key.
