# Elemental: the permanent Discord link

`passionseed.org/hackathon/discord` is the one link every paid Elemental
student can open on any day to get into the event Discord and their team
room (HAC-117, December 2026). Staff send everyone the same URL; nothing in it
is personal.

## What the page does

| Visitor | Page shows | Button does |
|---|---|---|
| Signed out | Sign in: Discord one-tap, or a 6-digit code to the email they paid with. A refused Discord sign-in (`?discord=email`/`auth`) says why | A Discord sign-in returns through `/auth/callback?next=/hackathon/discord`, which finds the account's paid sign-up (by account, by Discord, or, never claimed, the one unclaimed paid sign-up under the account's verified email) and links + joins in the same trip (`completeElementalDiscordFromAccount`) |
| Signed in, no paid sign-up on this account | `HomeNotFound` (with "your sign-up is on the Discord account" when the email paid elsewhere) | Switch to Discord, or the email code |
| No Discord linked (`connect`) | Steps, then "เข้า Discord ด้วยบัญชีของเรา" | `ConnectDiscord` with `returnTo="discord"`: the callback's `next` is `/hackathon/join/{token}?then=discord`, so it lands back here |
| Linked, not in the server (`rejoin`) | Which Discord is linked, and why it isn't in | A Discord sign-in back here (always Discord's consent screen, for shared devices); the sign-up's own Discord is re-joined with no claim and no owner state |
| In the server by invite, never added by the bot (`rejoin`/`unrecorded`) | "not tied to your team yet" | Same sign-in: adds the event role, the island seat and records the join |
| Discord in 100 servers (`rejoin`/`server_limit`) | How to leave a server | Same sign-in, after they leave one. No invite link (it fails the same way) |
| Seat conflict | "ask staff" (staff were already pinged) | Nothing |
| In the server (`ready`) | Team room card (`TeamRoomCard`) | Opens the team channel |

"In the server" is a live `GET /guilds/{id}/members/{discordId}` with the bot
token (`liveGuildMember`), because `discord_joined_at` only says the bot added
them once; a student who left still has it. When Discord can't be asked, the
page trusts `discord_joined_at`.

Any linked state also shows "ไม่ใช่ Discord ของคุณ?" (the sign-up page's
undo, behind a fresh email code).

The pure decision is `discordStep()` in `lib/hackathon/elemental/discord-page.ts`.

## Staff chase list

`/admin/hackathon/elemental/discord` (admin only) lists every paid sign-up not
in the server, in four buckets: seat conflict, Discord linked but not in the
server, signed in without Discord, never signed in. Each row has the reason
from `discord_error` (`discordErrorLabel`). The live server check lists all
members in one call per 1000 (`listGuildMemberIds`); it needs the bot's
Server Members intent, and falls back to `discord_joined_at` with a note.
It also falls back when the server has more than 5,000 members or the page
cursor stops moving, because a partial list would mark people as left.

Signing in with Discord on `/hackathon/discord` asks Discord to show its
account screen (`prompt=consent`), because that sign-in can claim a never
claimed sign-up by verified email: on a shared computer the student sees whose
Discord it is before anything is linked. Recording a join (`finishJoin`) only
writes while the sign-up is still paid and still that Discord's, so a parallel
unlink or relink is never overwritten.

## Data

No new tables. It reads `hackathon_event_registrations` (`user_id`,
`discord_user_id`, `discord_username`, `linked_at`, `discord_joined_at`,
`discord_error`; migration `20261126090000_elemental_discord_link.sql`) and
writes the same columns through `completeElementalDiscordLink`.

Env: `ELEMENTAL_DISCORD_GUILD_ID`, `ELEMENTAL_DISCORD_ROLE_ID`, and the bot
token (`DISCORD_SHIFT_BOT_TOKEN` or `DISCORD_BOT_TOKEN`). Without them the page
still links accounts and offers `ELEMENTAL_DISCORD_URL` (the invite).

## Behaviour change to know

`completeElementalDiscordLink` used to answer `taken` when the sign-up's own,
already-linked Discord came back through a different PassionSeed account. It
now re-joins that Discord to the server (no claim, no owner state needed),
because proving the same Discord again is exactly the recovery the permanent
link needs. A different Discord on a claimed sign-up is still `taken`.

## Testing

- `pnpm test lib/hackathon/elemental/__tests__/discord-page.test.ts app/auth/callback/route.test.ts lib/hackathon/elemental/__tests__/discordJoin*.test.ts`
- On a preview: open `/hackathon/discord` signed out, signed in with an
  unpaid account, and signed in with a paid test sign-up; then open
  `/admin/hackathon/elemental/discord` as an admin.
