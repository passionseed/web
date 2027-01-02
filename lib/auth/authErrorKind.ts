/**
 * Supabase Auth failures the person can act on. "offline" is any failure to
 * get an answer: no network, or the service down.
 */
export type AuthErrorKind = "busy" | "offline" | "refused";

export function authErrorKind(error: unknown): AuthErrorKind {
  const { status, name } = (error ?? {}) as { status?: number; name?: string };
  if (status === 429) return "busy";
  if (!status || status >= 500 || name === "AuthRetryableFetchError") return "offline";
  return "refused";
}
