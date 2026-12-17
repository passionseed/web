# Elemental gallery: "talk to this team"

Every project page (`/hackathon/elemental/gallery/<id>`) ends with a form for someone who wants to meet the team: a company, a problem owner, press. Link straight to it with `#contact`.

The request goes to staff, never to the team. Many teams are minors, so the page shows no student contact and staff make every introduction, in a group with staff in it.

1. The visitor sends their name, organisation (optional), an email or a phone/LINE ID, and what they want to talk about.
2. It is saved in `elemental_gallery_contacts` (migration `20261217180000_elemental_gallery_contacts.sql`): RLS on, no public grants, admin-only SELECT policy.
3. The PassionSeed bot posts in Discord #admin-chat: project, team, organisation and the start of the message. The visitor's name and contact stay on the admin page; an email or phone number typed in the message is masked. It uses `DISCORD_BOT_TOKEN`, like the Demo Day guest form.
4. Staff open `/admin/hackathon/contacts` (the "Contact requests" tab), check who it is, ask the team, and mark the request Linked up or Declined.

Spam: a hidden honeypot field and 10 requests per IP per hour. If the limiter is down the form fails closed.

Until the migration is applied, the form answers "it did not send" and the admin page says "Not set up yet". Apply the migration before releasing the page.

On a preview, `/hackathon/elemental/gallery/demo/demo-1` shows the whole flow with a made-up project. It saves and sends nothing.
