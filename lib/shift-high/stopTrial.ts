import "server-only";

/**
 * The stop-on-a-real-board trial (PS-343): one test site with its own database of made-up students
 * (docs/features/shift-high-stop-trial.md). Off everywhere else: production, staging and pull
 * request previews never set SHIFT_STOP_TRIAL, so the trial's pages do not exist there.
 */
export const stopTrialOn = (): boolean => process.env.SHIFT_STOP_TRIAL === "1";

/** The stop on trial, and the station of the 12-station map its answers are saved under. */
export const TRIAL_STOP = 3;
export const TRIAL_STATION = 5;

/** The made-up students: A and B are the team the page offers; C and D are a second team for automated checks. */
export const TRIAL_PEOPLE = {
  a: "a@stop-trial.invalid",
  b: "b@stop-trial.invalid",
  c: "c@stop-trial.invalid",
  d: "d@stop-trial.invalid",
} as const;
export const isTrialPerson = (raw: unknown): raw is keyof typeof TRIAL_PEOPLE => typeof raw === "string" && Object.hasOwn(TRIAL_PEOPLE, raw);
