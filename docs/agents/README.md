# Agent start page

For AI agents starting a thread in this repo. Find your task in the table,
read the two or three files it names, then start. `AGENTS.md` still holds the
rules; these files hold what threads kept working out again from nothing.

Why this exists: in 45 threads from 30 Nov to 6 Dec 2026, every support and
feature thread found the same tables, scripts and release steps again by
grep, and 6 of 12 support threads ended at the same cause (email delivery).

| Your task | Read first | First prompt to copy |
|---|---|---|
| A student, parent or mentor says something is broken (no email, bad link, wrong Discord, payment status) | [playbooks/support-ticket.md](playbooks/support-ticket.md), [context/email.md](context/email.md), [context/elemental.md](context/elemental.md) | [prompts/support-ticket.md](prompts/support-ticket.md) |
| A small feature or fix in the hackathon pages or the bot | [playbooks/small-change.md](playbooks/small-change.md), [context/elemental.md](context/elemental.md), [context/traps.md](context/traps.md) | [prompts/small-change.md](prompts/small-change.md) |
| Releasing: staging, production, the bot, a migration | [context/release.md](context/release.md) | |
| A lead thread briefing a child agent | [prompts/child-brief.md](prompts/child-brief.md) | |
| SHIFT High Island | [`components/shift/island/AGENTS.md`](../../components/shift/island/AGENTS.md) | |
| The whiteboard | [`docs/features/whiteboard.md`](../features/whiteboard.md) | |

## Layout

```
docs/agents/
  README.md         this page: task -> what to read
  context/          what is true about the code and how it runs (changes with the code)
  playbooks/        the order to do a kind of task in
  prompts/          first prompts to copy, one per kind of task
```

## Keeping it true

- This repo is public. No project ids, keys, names, emails or row data here.
  Ops facts (owners, sponsors, dates, mailboxes) live in the company brain.
- Each fact names the file it came from. When you find one that is wrong,
  fix it in the same pull request as your change.
- When a thread spends more than about 10 tool calls finding something that
  the next thread will also need, add it to `context/` before you finish.
- Lines marked "seen in threads" came from thread history, not from the code.
  Check them before you rely on them.
