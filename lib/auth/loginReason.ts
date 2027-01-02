import { shiftDiscordAuthError } from "@/lib/shift/discordAuth";
import { loginPath, withNext } from "./loginPath";

/** The only reasons /login shows. The address carries the key, never the words. */
export const LOGIN_REASONS = ["cancelled", "expired", "busy", "failed"] as const;
export type LoginReason = (typeof LOGIN_REASONS)[number];

export function asLoginReason(value: unknown): LoginReason | null {
  return LOGIN_REASONS.find((reason) => reason === value) ?? null;
}

const EXPIRED_CODES = new Set([
  "bad_oauth_state",
  "bad_oauth_callback",
  "flow_state_expired",
  "flow_state_not_found",
  "otp_expired",
]);
const BUSY_CODES = new Set(["over_request_rate_limit", "over_email_send_rate_limit"]);

/**
 * Reads Supabase Auth's error parameters. A provider's own refusal (the person
 * pressed Cancel) arrives as `access_denied` without an `error_code`; Supabase's
 * own refusals reuse `access_denied` but always name a code.
 */
export function loginReason(params: URLSearchParams): LoginReason {
  const code = params.get("error_code");
  if (code && EXPIRED_CODES.has(code)) return "expired";
  if (code && BUSY_CODES.has(code)) return "busy";
  if (!code && params.get("error") === "access_denied") return "cancelled";
  return "failed";
}

/**
 * Where a login that did not finish goes: back to /login with a reason and the
 * page they came for. Two failures keep their own page because they need steps:
 * a social account that belongs to someone else, and a Discord without a
 * verified email.
 */
export function loginFailurePath(next: string, params: URLSearchParams): string {
  const needsSteps = shiftDiscordAuthError(params) !== "discord_auth";
  if (!needsSteps) return loginPath(next, { reason: loginReason(params) });

  const extra: Record<string, string> = {};
  for (const key of ["error", "error_code", "error_description"]) {
    const value = params.get(key);
    if (value) extra[key] = value;
  }
  return withNext("/auth/auth-code-error", next, extra);
}
