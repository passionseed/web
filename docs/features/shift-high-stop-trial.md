# SHIFT High: one stop on a real whiteboard (trial)

A test site where made-up students answer stop 3 on the real team whiteboard (PS-343). It has its
own database on CSII with made-up data only. It cannot read or change the live database.

## What it does

1. `/shift-high/stop-trial` shows stop 3 for the signed-in student's team, with a picture of their board, or of exactly what they circled once it is sent.
2. The button opens the team's board. Nothing is added to it and no place is set aside: the team works anywhere.
   The first version drew a box for the stop. Big found it too rigid (23 Dec), since the lasso already says what the answer is.
3. Under the examples, "วางแคนวาสช่วยคิด" adds the optional blank canvas as ordinary pieces in one group, to the right of the team's work (`lib/shift-high/stopCanvas.ts`). Teammates with the board open see it at once.
4. The board's own lasso sends the answer. An untouched canvas counts as nothing, so it cannot be sent alone.

Answers are saved under station 5 of the 12-station map, which stop 3 takes over.

Examples and the canvas sit behind "คิดไม่ออก? ดูตัวอย่าง", closed at first, so a team starts from the
question. The three examples are made up, on three topics and in three forms. If most answers end up
looking like one of them, take them away. If teams leave the board empty, show them earlier.

## Where it is switched on

Only where the server has `SHIFT_STOP_TRIAL=1`. Production, staging and PR previews do not set it, so
the pages answer "not found" there and the whiteboard is unchanged.

## The test site on CSII

Everything is in `~/passionseed/stop-trial/` (private to its owner):

- a Supabase stack, project `shift-stop-trial`, reachable only from the server itself, 2 GB of memory at most per container;
- the site, container `shift-stop-trial-web`, at `pr-trial.passionseed.org`. It opens only with the private link, whose key is in `link.secret`. Never commit it;
- `reset.sh people` (or `qa`, the automated checks' team) empties that team's board and answers, `remove.sh` removes the whole trial.

The database was built from `supabase/migrations`, without any live rows. One file did not apply
(`20261122120000_lock_down_student_data.sql` needs tables no migration creates). Scheduled jobs and the
inbox trigger were removed, because they call live services.

## Not part of the trial yet

Each member's "what I thought at first" note, the other six stops, a mentor's review, and a real student.
