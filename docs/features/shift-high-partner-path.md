# SHIFT High: 7 stops built around one real place (proposal)

Linear PS-343. Big, 26 Dec 2026: teams find a partner first, build with it, then try it for real.
**Not approved. This branch exists so Big can compare it with the 7 stops on #806.** Previews and local
dev only. Nothing here changes the live 12-station map, the database or any student. All Thai is a draft.

## The idea

Today a team can reach stop 5 on friendly opinions. Here the same 7 slots run through one real place that
agrees to a bit more each time:

| Stop | What the team earns | What the place gives |
|---|---|---|
| 1 | Three talks, and one place sent to staff to check | 10 minutes |
| 2 | One visit, one number counted by the team | 20 minutes |
| 3 | A partner: marks on the sketch, and who, what and when | One real task and a date |
| 4 | It works on three real samples | Three samples with names removed |
| 5 | Real use, with the go, fix or stop line written first | A 5-day or 1-day try |
| 6 | The same number again, and the partner's own decision | A clear answer |
| 7 | The story, and an ask that leads to the next place | A yes or no on its name |

- The seven blocks (`blocks.ts`) still map to the same stops.
- Students and partners read "ลอง 1 วัน" or "ลองใช้ 5 วัน", never "pilot".
- `PARTNER_STEPS` and `PartnerTrail` show how close a team is, on the map and on the team page.
- A team without a partner goes on. It sees what it does instead, never a row of empty steps.

## Safety

`lib/content/shift-high/safety.ts` holds the one rule (`WHO_TO_MEET`) and what a visit adds (`AT_A_PLACE`).
**Every visit waits until `CHECKER` has checked the place.** Big has not named that adult, so it reads
"พี่ (fill in)". Until there is a name, no team should start visits. The lock is only shown here: the real
version must also refuse it on the server.

This differs from the written proposal in one place. Its stop 1 ended with a booked visit. With visits locked,
stop 1 ends when the team sends one place to be checked, and the date comes after that.

## Made-up teams

| Team | Shows | Map | Loop |
|---|---|---|---|
| School library | About to win its partner; later at stop 5 | `/shift-high/map/seven` | มีพาร์ตเนอร์ |
| Exam plan | No partner, and doing fine | `?team=solo` | ยังไม่มี |
| Lost and found | Its place is not checked yet | `?team=wait` | รอตรวจที่ |

## If Big picks this

Move the content into #806, then add to the real version: the place, who checked it and when, and the lane
(5 days, 1 day, no partner yet). `docs/features/shift-high-loop.md` lists the rest.
