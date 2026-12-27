import { parentState, type ParentState } from "./research";

/** One team member as the staff parent reminder reads it (scripts/elemental-parent-reminder.ts). */
export type ParentReminderRow = {
  id: string;
  nickname: string | null;
  full_name: string;
  age: number;
  parent_email: string | null;
  parent_consented_at: string | null;
  parent_declined_at: string | null;
  parent_withdrawn_at: string | null;
  parent_offline_consent_at: string | null;
  registration_status: string;
};

export type ParentReminderPick = {
  /** Paid, under 20, an address on file, and the parent never answered. */
  send: ParentReminderRow[];
  /** Paid and under 20 but no parent address yet: reach these through LINE. */
  noAddress: number;
  /** Every other paid member, by state, for the printout. */
  skipped: Partial<Record<ParentState, number>>;
};

/**
 * Who gets the staff reminder (Big, 2026-12-06): only parents who never
 * answered. A parent who declined or withdrew made a choice, and one whose
 * yes came by LINE or paper is done, so none of them are emailed again.
 */
export function pickParentReminders(rows: ParentReminderRow[]): ParentReminderPick {
  const pick: ParentReminderPick = { send: [], noAddress: 0, skipped: {} };
  for (const row of rows) {
    if (row.registration_status !== "paid") continue;
    const state = parentState(row);
    if (state === "waiting" && row.parent_email?.trim()) pick.send.push(row);
    else if (state === "not_sent") pick.noAddress++;
    else pick.skipped[state] = (pick.skipped[state] ?? 0) + 1;
  }
  return pick;
}
