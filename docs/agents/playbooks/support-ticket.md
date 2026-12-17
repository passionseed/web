# Playbook: a support ticket

Someone says something is broken for one person. From 12 such threads on 4 to
6 Dec 2026, the causes were:

| Cause | Threads |
|---|---|
| Email provider limit or silent drop | 6 |
| Two accounts, or the wrong Discord account linked | 4 |
| A typo or wrong email address | 3 |
| A code or deploy bug | 3 |

(Some threads had two causes.) So check in that order of likelihood.

## Steps

1. **Is it already known?** Search open Linear issues and the lead thread for
   the same symptom from today. If it is, add this case there and stop. Don't
   open a second investigation.
2. **Find the person's rows** (see [context/elemental.md](../context/elemental.md)):
   the registration, the member row, the auth account. Look for a second
   account for the same person.
3. **Email symptom?** Follow [context/email.md](../context/email.md) in order.
4. **Link or page error?** Read the runtime logs for that route at the time
   it happened, and check what merged or released just before. One broken
   filter in a merged pull request stopped every send on 5 Dec.
5. **Name the cause in one line** and which kind of fix it needs:

   | Fix | Rule |
   |---|---|
   | Reply only (the person did something, or needs to) | Draft the reply in Thai. A person sends it. |
   | Data fix for one row | Show the before and after of that row, then ask for the go. |
   | Code fix | [small-change.md](small-change.md). Say whether other people are hit now. |
   | Production setting (for example `EMAIL_PRIMARY`) | Ask the lead thread first, then a person's go. |

6. **Count who else is affected** with one totals query. A ticket that affects
   more than one person is a bug, and the fix is in the product, not the row.
7. **Close out:** comment on the Linear issue with the cause, the fix and the
   count. If the cause is new, add one line to `context/elemental.md` or
   `context/email.md`.

## Don't

- Say a command or feature doesn't exist before reading the bot's command
  registry. One thread did, then had to take it back.
- Hunt for tokens or logins. If the one in the env file fails, ask.
- Release to production to fix one ticket without checking who else is
  releasing ([context/release.md](../context/release.md)).
