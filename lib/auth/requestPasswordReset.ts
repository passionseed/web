import type { AuthError } from "@supabase/supabase-js";

/** Every answer that could hint at an account waits this long, sent or not. */
export const ANSWER_AFTER_MS = 1500;

export type ResetRequestOutcome = "sent" | "busy" | "offline";

/**
 * Turns Supabase's answer into one that never says whether the email has an
 * account. An unknown email succeeds at once; a known one is slower (it sends
 * mail) and can fail (mail limit per person, mail server down). So those all
 * read "sent", after the same wait. Only failures that come before Supabase
 * looks the email up are reported.
 */
export async function resetRequestOutcome(
  request: Promise<{ error: AuthError | null }>,
  waitMs = ANSWER_AFTER_MS
): Promise<ResetRequestOutcome> {
  const early = request.then(
    ({ error }) => {
      if (!error) return null;
      console.error("[forgot-password] Supabase refused:", error.code ?? error.name, error.status);
      if (error.code === "over_request_rate_limit") return "busy" as const;
      return error.status ? null : ("offline" as const);
    },
    () => "offline" as const
  );
  const wait = new Promise<null>((resolve) => setTimeout(resolve, waitMs, null));
  // A reportable failure answers now; everything else waits for the clock.
  const first = await Promise.race([early.then((outcome) => outcome ?? wait), wait]);
  return first ?? "sent";
}
