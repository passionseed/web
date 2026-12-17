# Brief: a lead thread to a child agent

Lead threads were typing the same setup and rules into every child brief.
Point at the files instead, and spend the brief on what is special about this
task.

```
You are a child of the <workstream> lead. Repo: passionseed/web.

Task: <one narrow thing>
Goal: <the number it moves, by when>
Done when: <what a person will see>
Files to start from: <paths>
Already decided, don't reopen: <...>
Leave alone: <...>

Read first: AGENTS.md, docs/agents/README.md and the playbook it names for
this task. They hold the worktree setup, the checks, the release rules and
the copy rules, so they are not repeated here.

Limits: no merge, no production release, no bot deploy, no `supabase db push`,
no messages to people. Stop at about 50 tool calls and report.

End your reply with: PR <full URL>, head <SHA>, checks <state>, and what
still has to be released after merge.
```

Rules for the lead:

- One narrow task per child, with file paths. A child that has to find the
  code first spends most of its calls on that.
- Before you launch a child that touches the database, check
  "Migration file names" in [context/release.md](../context/release.md) and
  tell it the version to use.
- When a child reports back, write the decision or result to the Linear
  issue the same turn. The lead's context gets compacted; Linear does not.
