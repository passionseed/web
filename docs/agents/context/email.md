# Email: how it is sent and how to check it

Read from `lib/email/brevo-fallback.ts` and `.env.example` on `main`,
2026-12-06. Check that file again before relying on the order below.

## The chain

1. **Resend** first. Its free plan stops at 100 emails a day. On 2 to 3 Dec
   2026 that cap dropped sign-up, login-code and parent-consent emails.
2. **Brevo** takes a message only when Resend answers with a limit error
   (HTTP 429, or a quota or rate-limit error name). Any other Resend error is
   not retried. Brevo is off without `BREVO_API_KEY`.
3. **MailerSend** is the last backup, when Brevo cannot take a message that
   Resend refused for its limit. Off without `MAILERSEND_API_KEY`.

`EMAIL_PRIMARY` changes who goes first: `brevo` (Brevo, then Resend) or
`mailersend` (MailerSend, then Resend, then Brevo). It is set in the hosting
environment, so changing it is a production change and needs a person's go.

## "The email never arrived": check in this order

1. **Is the address right?** Typos were the cause in 3 of 12 tickets. Compare
   the address on the row with what the person says, letter by letter.
2. **Was a send attempted?** For parents, `parent_email_sent_at` on
   `hackathon_event_registration_members`. For other mail, the runtime logs
   for the route that sends it.
3. **Which provider took it, and did it deliver?** A provider can accept a
   message and still not deliver it (seen in threads, 5 Dec 2026). Look at
   that provider's own delivery log, not only our logs.
4. **What is `EMAIL_PRIMARY` right now, and who set it?** Ask in the lead
   thread before changing it: on 5 Dec three threads changed or questioned
   this setting on the same day.
5. **Only then** suggest spam folders or a resend.

If more than two tickets in a day end at step 3 or 4, stop fixing tickets one
by one. Tell the lead thread it is a delivery outage and fix the provider.

## Sending to many people

A script that mails more than the daily cap will stop part-way (one reminder
run stopped at 73 of 444, seen in threads). Before a bulk send: count the
recipients, compare with what is left of today's cap on the provider that is
first, and say both numbers when asking for the go.
