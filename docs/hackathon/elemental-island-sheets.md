# Elemental island: the sheets

`/hackathon/island` is one full-screen island (PR #648). Everything else opens
in a sheet over it (`live/SheetFrame.tsx`: from the bottom on a phone, a side
panel from 768px), so students never leave the island during the event.

## Controls

| Where | Control | Opens |
|---|---|---|
| Title card, top left | ดูทั้งเกาะ / ขยายให้แตะง่าย | Toggles the whole island and the close-up (phones, and wide screens only when it helps) |
| Bar, bottom | รายชื่อแปลง (with five tiny level bars) | One sheet: the five element level bars, then the plot list |
| Bar | อันดับ | The ranking (HAC-118, [elemental-island-rank.md](elemental-island-rank.md)); only when it can be read |
| Bar | บทเรียน | The lessons; only while `lessonsOpen()` (`ELEMENTAL_LESSONS=on`) |
| Bar | ตารางงาน | The event board |
| The plaza in the middle | A button over the plaza tiles (`plazaBox`, model.ts), name "ลานกลางเกาะ เปิดตารางงาน" | The event board |

Layout choice (2026-12-07): the bar had four controls; with two more it would
wrap at 375px. The level bars and the plot list now share one sheet, and the
zoom toggle moved into the title card's row. The bar keeps one row of 48px
buttons at 375px (measured: 18 to 357 px).

`?screen=1` shows none of these: no buttons, no sessions read.

## Learn sheet

`IslandLearn` (`IslandPanels.tsx`): the lessons of `/hackathon/island/learn`
grouped by workshop (`lessonSections`, the same as the learn page), each row a
link to its player (`lessonPath`, `?edition=` kept), and a link to the full
learn page. No progress per viewer here (that needs the viewer's sign-in read;
the learn page has it). `/hackathon/island/learn` is unchanged.

## Event board sheet

`EventBoard` (`IslandPanels.tsx`): `SCHEDULE` and `SCHEDULE_NOTES` from
`lib/hackathon/elemental/guidebook.ts`, then `SpeakerSessions` with
`source="island"` (opens counted, see
[elemental-speaker-sessions.md](elemental-speaker-sessions.md)).

- Today (Bangkok) gets a white rule and the tag วันนี้ (`aria-current="date"`);
  past days are dimmed. `board.ts` reads the guidebook's Thai day labels
  ("ศ. 4 ธ.ค.") as dates in `EVENT_YEAR` (2026).
- The page reads the sessions with `loadSessions()`, which falls back to the
  seed on a database error; any other failure leaves the board with the
  schedule alone. The island never breaks for it.

## Tests

`components/hackathon/elemental/island/__tests__/` (`ElementalIslandView.test.tsx`,
`page.test.tsx`, `board.test.ts`).
