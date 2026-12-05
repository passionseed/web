/**
 * Synthetic update round states (20261130140000) for tests: no student, no id,
 * totals only, as shift_quest_update_round answers them after updateRoundFrom.
 */
import type { UpdateRoundState } from "@/lib/shift-island/updateRound";

const ROUND_AT = Date.UTC(2026, 11, 1, 12, 10) / 1000; // 19:10 Bangkok, 2026-12-01
const END_AT = ROUND_AT + 35 * 60;

const tonight = (over: Partial<NonNullable<UpdateRoundState["tonight"]>> = {}): NonNullable<UpdateRoundState["tonight"]> => ({
  day: "2026-12-01",
  booked: false,
  attended: false,
  count: 3,
  roundAt: ROUND_AT,
  endAt: END_AT,
  phase: "open",
  ...over,
});

/** Before 19:10, no seat yet. */
export const ROUND_OPEN: UpdateRoundState = { time: "19:10", today: "2026-12-01", canBook: true, tonight: tonight(), next: null };

/** Before 19:10, booked (the total includes the viewer). */
export const ROUND_BOOKED: UpdateRoundState = { ...ROUND_OPEN, tonight: tonight({ booked: true, count: 4 }) };

/** After 19:45: tonight's round is over (the viewer had a seat and came), tomorrow is open. */
export const ROUND_AFTER: UpdateRoundState = {
  ...ROUND_OPEN,
  tonight: tonight({ booked: true, attended: true, count: 4, phase: "over" }),
  next: { day: "2026-12-02", booked: false, count: 1 },
};

/** After 19:45: the viewer had a seat and did not come (said neutrally), tomorrow is open. */
export const ROUND_AFTER_AWAY: UpdateRoundState = {
  ...ROUND_AFTER,
  tonight: tonight({ booked: true, attended: false, count: 4, phase: "over" }),
};

/** 19:20: the round is on and the viewer has no seat. */
export const ROUND_LIVE_LISTEN: UpdateRoundState = {
  ...ROUND_OPEN,
  tonight: tonight({ phase: "live" }),
  next: { day: "2026-12-02", booked: false, count: 0 },
};
