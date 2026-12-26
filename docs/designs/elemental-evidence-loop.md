# Elemental: the evidence loop (report page, seven boxes, hand-in)

Status: design, 2026-12-02. Decided with Big in the Island lead thread.
Nothing here is built yet. Thai lines are DRAFT and need the three-model
review in `AGENTS.md` before they ship.

Event dates and times come from
`components/hackathon/poster/elemental/facts.ts`. Baseline numbers from the
last hackathon live in company-brain `numbers.md`, not here.

## Why

Two goals for Elemental (Big, 2026-11-30):

1. Problem owners get regular updates on the teams working on their problem.
2. Students talk to more mentors and post more progress updates.

Until now the island counted **testers**: each `/tester` entry grew the team's
tree one stage. That rewards volume, not learning. A team with seven made-up
testers looked the same as a team that found a real painkiller. It also
counted nothing during the first three days, when teams interview people and
have nothing to test yet.

This design starts from what a team should leave with, and makes every screen
(the team's page, the island, the owner update, the mentor talk and the
hand-in) read the same evidence.

## Backward design

**Outcome:** a usable project that worked with a real stakeholder, with at
least one feedback loop.

| Objective | Meaning |
|---|---|
| O1 | Understand a problem clearly, with pain big enough to need a painkiller |
| O2 | A usable prototype at the right size, not too big and not too small |
| O3 | Able to pitch it to real potential users |

### The seven pieces of evidence

Each piece is one **box**. The team's tree stage is the number of boxes
ticked (the tree already has seven stages, `MAX_STAGE` in
`lib/elemental/island/scene.ts`).

| Box | Evidence | How the team shows it | Who ticks it | Expected by |
|---|---|---|---|---|
| E1.1 | Named the target customer | One line: "ลูกค้าของเราคือ…" | Auto when filled in; a mentor can send it back | Sat 5 Dec |
| E1.2 | Talked to 3 right targets, and at least 2 described a workaround they use now | 3 interview reports, each with "is this person your target? yes" and "how do they deal with it now?" | Auto at 3; staff spot-check | Sun 6 Dec |
| E1.3 | One-sentence problem statement | The sentence below | Mentor, one tap during a talk (staff can too) | Mon 7 Dec |
| E2.1 | No more than 3 features, each pointing to a pain someone named | A list of features, each linked to an interview line | Mentor, one tap during a talk (staff can too) | Tue 8 Dec |
| E2.2 | A target finished the main task without help | A test report: "could they do it without help? yes" | Auto on the first yes from a target | Tue 8 Dec |
| E3.1 | Changed something because of real feedback | A before and after in the hand-in | Auto at hand-in | Thu 10 Dec |
| E3.2 | Pitched to 3 potential users, and at least 1 showed a real behaviour | 3 pitch reports with a behaviour chip | Auto | Thu 10 Dec |

A user trying the changed version (a retest) is a **bonus badge pip**, not a
box: three build days are too few to require it.

**Why each one:**

- **Painkiller test (E1.2).** If people already spend time or money on a
  workaround, the pain is real. If they don't bother, it's a vitamin. This is
  the workaround hunt from the Sat 5 Dec workshop.
- **The problem sentence (E1.3)** replaces a value proposition or JTBD
  canvas, which is too heavy for M.3 to M.6 in one week. It holds the job to
  be done, the pain and the workaround, fits on a board frame, and a mentor
  can check it in a minute:

  > *[ลูกค้า]* ต้อง *[งานที่ต้องทำ]* แต่ *[ปัญหาที่เจ็บ]* ตอนนี้เขาแก้ด้วย *[วิธีที่ใช้อยู่]* ซึ่งยัง *[ไม่ดีตรงไหน]*

- **Not overbuilding (E2.1)** is checked the positive way round: every feature
  has to point to a pain someone named. That can be seen, where "didn't
  overbuild" can't.
- **The loop (E3.1)** is required as a change the team made because of
  feedback, shown as a before and after. A paper sketch or a mocked-up screen
  counts as a prototype, so a team can test on Sun 6 or Mon 7 Dec and still
  have time to change something.
- **Real interest (E3.2)** is a behaviour, never an opinion: "would you use
  it?" invites polite yeses.

### Keeping feedback genuine

Nobody can verify every conversation, so the design makes faking pointless
and real feedback easy:

1. **A primer before each interview or test report**, also taught at the
   Sat 5 Dec 10:00 workshop:
   - Ask about the last time it happened, not whether they like your idea.
   - Ask how they deal with it now.
   - Don't explain your idea until you have listened.
2. **Fact questions.** "The last time this happened, what did you do?" A real
   answer has a time, a place and an action; a made-up one is vague.
3. **Bad feedback counts the same as good.** "They didn't get it" earns the
   same box. The nightly card can feature the day's most surprising finding.
4. **Behaviour chips for E3.2:** asked to use it again, showed a friend,
   asked when it's ready, or nothing happened. "Nothing happened" is a valid
   answer. No names or contacts.
5. **Light checks.** Staff already have Reviewed and Remove on the mirror
   posts. At a mentor talk, the mentor asks about one person from the team's
   reports.

### The human-check risk

SHIFT stalled because submissions waited for a reviewer who never came. Here
only two of the seven boxes need a person, both are ticked inside a mentor
talk the team has already booked, staff can tick them too, and each box has a
date. A box past its date turns into a nightly-card nudge to book a mentor.

## What the team sees

### 1. The report page

One web page, opened from a pinned button in each team channel and from the
team home. Three taps and two short lines.

1. **What happened?** Interview, test, or mentor talk.
2. **Who, and what you learned.** Tap a type of person (เพื่อน, ครู,
   ผู้ปกครอง, แม่ค้า / เจ้าของร้าน, คนในชุมชน, อื่น ๆ), never a name.
   Then two lines that depend on the type:
   - Interview: what they do now (the workaround), what you learned. "Is this
     person your target?"
   - Test: what they tried, could they do it without help, what you will
     change. Their words (optional).
   - Mentor talk: what the mentor said, what you will do next.
3. **Preview, then send.** The page shows exactly what the problem owner will
   read before it is sent, then the boxes ticked and the tree.

It saves into the same records as `/tester` (`elemental_tester_entries`)
with a new optional `kind` column (interview, test, mentor), so the canvas
note, the staff mirror, the owner update and the tree all keep working.
`/tester` stays as a Discord fallback and saves as `test`. The same contact
check (`piiKind`) runs on every field.

### 2. The seven boxes

On the team home: seven boxes, ticked as the team earns them, the tree, and
**one "next box"** that says the single thing to do next.

### 3. The board

Each team's project board gets one frame per box: target customer,
interviews, problem sentence, features (painkiller, nice to have), tests,
before and after, pitches. Reports land in the matching frame. Frames can be
added to boards that already exist.

### 4. The island

The island stays as built and gets no new art for this event. It is a thin
scoreboard: the picture the bot posts at the 19:55 campfire call and the
20:30 nightly card, and the big screen on Demo Day. Students never go there
to work. The only change: a tree's stage is the number of boxes ticked
instead of the number of testers.

Houses (one kind per element, built in stages) were considered and dropped
for this event: new art two days before opening was the biggest risk.
Revisit after Demo Day.

## Mentors

- **Before the talk:** the booking and the reminder show which boxes are
  ticked and the team's last two report lines, in the team's own channel.
- **In the talk:** the mentor ticks E1.3 or E2.1, or sends it back with one
  line. This gives every talk a purpose, which is the reason to book and not
  cancel.
- **The nightly card** adds "พรุ่งนี้มีพี่ว่าง": open mentor slots per
  element for the next day.

## Problem owners

- **Update every 2 days and the live page** (already built,
  `docs/runbooks/elemental-owner-digest.md`) show each team's boxes, for
  example "4 of 7: has a problem statement, not tested yet", beside the
  lines teams already send.
- **Owners don't reply to teams directly.** Owners already hold group Q&A
  sessions (`owner-qa`). Before a session, teams submit public questions;
  staff approve them and ask them on the teams' behalf. An approved question
  is visible to every team on that element. Adults outside PassionSeed never
  get a private channel to a student.

## Hand-in (Thu 10 Dec 18:00)

Today the web hand-in takes a project name, a video link, a description and
an optional prototype link (`hackathon_event_handins`). A video shows the
product and the pitch, but on its own it shows video editing, not evidence.

The hand-in becomes **one page per team plus a short video**:

| Part | What |
|---|---|
| The seven boxes | Filled in from the week's reports. The team checks and adds, never rewrites. |
| Before and after | Required: "before, it did X; a user said Y; now it does Z" |
| Video | Up to 3 minutes, in this order: the problem (what they heard), demo, the change they made, what's next. A screen recording with voice is fine. |
| Prototype | Link, with the main task written next to it so judges can try it |

Judges see the seven boxes first, then the video, then the prototype.

**Judging (Fri 11 Dec, online, decides every prize).** The judging sheet uses
the 4 criteria Angpao set on 20 Nov. Each box counts under exactly one of
them. The boxes show that a step happened, and judges score how well it was
done, 1 to 5. Weights are drafts and, with the box rule, still Big's call
(brain `private/hackathon-ops/judging.md#the-sheet`).

| Criterion | Weight (draft) | Boxes |
|---|---|---|
| Does it work? | 35% | E2.1, E2.2 |
| Evidence from real people | 30% | E1.2, E3.1 |
| Understanding the problem, plus the next 4 weeks | 25% | E1.1, E1.3 |
| Pitch | 10% | E3.2 |

**Export for the judging sheet.** From Thu 10 Dec 18:00, staff download one
CSV with one row per handed-in team. It has these 17 columns in exactly this
order. Staff paste the rows, without the header, into `Teams!B4`, which fills
columns B to R:

| # | Column | Value |
|---|---|---|
| 1 | team | Team code |
| 2 | board | Board name (or ทีมปริศนา + code) |
| 3 | project | Project name |
| 4 | element | `Water`, `Earth`, `Air`, `Fire` or `Aether`, exactly as written: they're the sheet's dropdown values and prize lookup keys |
| 5 | video | Video link |
| 6 | prototype | Prototype link |
| 7 | task | The main task to try |
| 8 | page | Hand-in page link |
| 9 | before_after | The before-and-after line |
| 10–16 | E1.1, E1.2, E1.3, E2.1, E2.2, E3.1, E3.2 | The seven boxes, 1 or 0 |
| 17 | retest | The retest pip, 1 or 0 |

The gate checks ("In by 18:00", "fits the theme", "no hard line broken") are
sheet columns T to V. Staff fill them by hand, so the export leaves them out.

The export carries no names, schools, contacts or Discord ids, only what
judges already see on the hand-in page.

**Video privacy:** no faces or names of testers unless they agreed; most
testers are students too. Hands, screens and the prototype are enough.
Owners see the hand-in page; the video only with the team's agreement.

Teams must hear at the opening on Fri 4 Dec that their reports become their
hand-in. That is the reason to report all week.

## Privacy rules (unchanged, restated)

- Owners see only the "tried", "changed" and "learned" lines and the boxes.
  Never "who" or a quote, never names, schools, contacts, photos or Discord
  ids. Teams show under their board name or ทีมปริศนา + a code.
- No private 1:1 channel between an adult and a student. Mentor talks happen
  in the team's own voice room; owner contact goes through staff at a group
  Q&A.
- Every free-text field passes the contact check, and staff can remove any
  entry.

## Build order

| # | Item | Ready by |
|---|---|---|
| 1 | Report page with the primer, the `kind` column, the pinned button | Thu 3 Dec rehearsal |
| 2 | Seven boxes on the team home; tree stage = boxes ticked | Thu 3 Dec rehearsal |
| 3 | Board frames, and reports landing in them | Thu 3 Dec rehearsal |
| 4 | Mentor brief, one-tap tick, open slots on the nightly card | Sat 5 Dec |
| 5 | Questions for owner Q&A | Before the first owner Q&A session |
| 6 | Hand-in page (boxes, before and after, video, prototype), plus the staff CSV export for the judging sheet | Tue 8 Dec |

Anything for the rehearsal that is not green by Thu 3 Dec 15:00 doesn't ship;
the trees and `/tester` keep working as they are. Migrations are additive,
dry-run first, and applied before the web release that needs them.

## Targets

- Each team: at least 2 confirmed mentor talks over the event.
- Each team: at least 1 report a day.
- Mentor bookings cancelled: at most 25%.
- Every problem owner: an update at least every 2 days.

## Open

- Judging weights and the box rule (Big's call). The sheet and the export
  columns above are settled.
- Item 5's date: owner Q&A sessions run 6 to 9 Dec (web PR #515), so the
  questions are needed by Sun 6 Dec morning.
