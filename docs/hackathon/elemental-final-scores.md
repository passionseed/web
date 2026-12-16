# Elemental final scores (HAC-107)

Judges score each finalist team on Fri 11 Dec 2026; results are announced at
Demo Day on Sat 12 Dec. This page says what is stored, who sees what, how to
lock and export, the formula, and what Big has not decided yet.

## Pages

| Who | Page | What they do |
|---|---|---|
| Judge (problem owner) | `/hackathon/elemental/owner/scores` | The judge desk: the finalists they score in pitch order, one at a time, with the submitted work (or "ยังไม่ส่งงาน"), a note box, 1 to 10 on each of the four criteria, saved by itself. Linked from the owner page for orgs that said they judge. Design: [elemental-judge-desk.md](elemental-judge-desk.md). |
| Staff | `/admin/hackathon/elemental/scores` | Ticks the finalists (one checkbox per team, grouped by element, saved at once, count per element). Sets the pitch order per element. Per team: each judge's total, mean, judge count, spread, sorted by mean; short teams flagged; lock switch; CSV export; enter a score for a judge. |

A judge reaches the page with their owner login (session cookie), or with the
signed owner link staff already send (`?o=<org>&el=<element>&s=<signature>`,
made with `pnpm elemental:owner-kit link <org> [element]`): append
`/hackathon/elemental/owner/scores?o=…&el=…&s=…`. Identity always comes from the
signature, never from a field in the request. A valid link wins over an older
login cookie, so the link decides the element. Links signed with the legacy dev
key (`ELEMENTAL_OWNER_LINK_LEGACY_SECRET`) can't score; those owners log in by email.

Last save wins: if staff enter a score for a judge and the judge later saves
the same team, the judge's own save replaces it (and the staff mark goes).

## Who may score which teams

- An org may score when its confirmation form says it judges (`roles.judge`),
  or it picked a judging slot, or it is on `ELEMENTAL_FINAL_JUDGES_ALL_TEAMS`.
  Mentor-only orgs can't.
- It scores the **finalists** of its own element: the teams staff ticked on
  the staff page (`elemental_teams.finalist_at`). A finalist needs no hand-in;
  the judge sees "ยังไม่ส่งงาน" until it hands in. The hand-in is a web hand-in
  (`hackathon_event_handins`) or a Discord `/handin` link (`elemental_teams.handin_url`).
- While no team is ticked, judges get an empty list with "ยังไม่มีทีมเข้ารอบ",
  never every team. The save route refuses a team that is not a finalist.
- Unticking a team hides it from judges; scores they already gave stay and
  staff still see them.
- Staff can still see and enter scores for any live team, finalist or not.
- `ELEMENTAL_FINAL_JUDGES_ALL_TEAMS="org-a,org-b"` (server env, comma-separated
  org slugs, empty by default) makes those orgs score every finalist of every element.
  Use it for the named judges once Big decides (see below). A named judge
  without an org gets a slug and a link: `pnpm elemental:owner-kit link judge-<name>`.

## What a judge sees (privacy)

The consent students and parents accepted says judges see only the submitted
work. The judge page gets, per team: the board name (or the "ทีมปริศนา XXXX"
placeholder, same rule as the owner feed), the element, and the hand-in: title,
clip link, description, prototype link (http(s) links only). Nothing else: no
member names, contacts, schools, ages, Discord names, staff notes or memos,
voice data or island rank. `toJudgeTeam` in
`lib/hackathon/elemental/final-score.ts` builds this field by field, and
`lib/hackathon/elemental/__tests__/final-score.test.ts` fails if a member field
gets through. A judge sees only their own scores, never another judge's.

## What is stored

Finalists: `elemental_teams.finalist_at` (migration
`20261209170000_elemental_finalists.sql`), when staff ticked the team; null
means not a finalist. Before that migration is applied, every team reads as not
a finalist, so judges see no team.

Table `elemental_final_scores` (migration `20261209000000_elemental_final_scores.sql`):

| Column | Meaning |
|---|---|
| `edition`, `team_id` | The edition and the `elemental_teams` row |
| `judge` | `org:<slug>` (a problem owner) or `staff:<auth uid>`; never a typed name |
| `works`, `evidence`, `problem`, `pitch` | Raw scores 1 to 10 (1 to 5 until 2026-12-11, when migration `20261211080000_elemental_final_scores_ten.sql` doubled the rows already saved), in `CRITERIA` order (35, 30, 25, 10 points) |
| `comment` | Optional, up to 2000 characters, staff only |
| `entered_by` | The staff account that typed the row for the judge; null when the judge saved it |
| `created_at`, `updated_at` | When |

One row per judge per team; saving again replaces it. RLS is on, admins can
read, and nobody writes from the browser: the judge route and the staff page
write with the service role after checking who the caller is.

`elemental_editions.final_scores_locked_at` is the lock. While it is set, a
trigger refuses every insert, update and delete on the edition's scores, staff
ones included. Deleting a team (or the edition) still removes its scores.

## AI review (staff only)

The staff page has an "AI review" section under "Per team": a machine read of
each hand-in (blended 1 to 5 on the four criteria, the same formula, a total out
of 100, a short reading, and staff-attention notes such as a leaked token or a
face on screen). It is a reading aid. It is **not** counted in the judges'
mean, the CSV does not include it, and judges never see it.

Stored in `elemental_ai_reviews` (migration `20261211120000_elemental_ai_reviews.sql`):
one row per team, RLS on, admins read, written only with the service role. The
review text is loaded into the database by staff and never committed here,
because this repo is public. Code: `lib/hackathon/elemental/ai-review.ts`,
`lib/supabase/elemental-ai-reviews.ts`, `components/admin/hackathon/elemental/AiReviewsSection.tsx`.

## Formula

In one pure file, `lib/hackathon/elemental/final-score.ts`:

- judge total = sum over the four criteria of (score ÷ 5) × points, out of 100
- team result = mean of its judges' totals
- equal means are shown as ties; there is no tie-break rule

Only raw scores are stored, so changing the formula needs no migration.

## How to lock, export and enter for a judge

- **Lock:** "Lock judging" on the staff page. Unlock the same way.
- **Export:** "Export CSV" (team, element, mean, judges), sorted by mean.
- **Short of judges:** a team is flagged when it has fewer judges than the most
  any team of its element has. Set the number with `?expected=3` on the page
  (and the CSV link follows).
- **Enter for a judge:** the form at the bottom. Pick the team and the judge
  (orgs with a judging slot or a score so far, or "Me" for a staff account).
  The row shows "(entered by staff)".

## Decided by Big

- **Finalists only** (2026-12-09). Judges score only the finalists; Big picks
  them by hand and staff tick them on the staff page. See "Who may score which teams".

## Undecided by Big

Each can go either way without a migration:

1. **Who scores which teams.** Built: owners score their own element. Whether
   the three named judges score every finalist: add their slugs to
   `ELEMENTAL_FINAL_JUDGES_ALL_TEAMS`.
2. **How owners' and judges' scores combine.** Built: every judge counts the
   same in the mean. Weighting groups differently is a change to
   `summarizeScores` only (rows keep the judge key).
3. **Whether staff island-rank scores count.** Built: they don't. The island
   rank (`island-rank.ts`) is untouched; adding it would be a new term in the
   formula file.

## Retention

Scores hold no student data: a team id, org slugs and staff account ids.
`elemental_purge_edition` does not touch them; staff ids in `judge` and
`entered_by` stay until the edition row is deleted.
