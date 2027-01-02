/**
 * Which username other people may see.
 *
 * A new account gets its username from the database trigger handle_new_user():
 * the whole part of the email before the "@", or "user_" plus 8 characters of
 * the id, with "_1", "_2" and so on when the name is taken. Students are
 * minors, so that generated name stays hidden from other people until the
 * person has picked one.
 *
 * Pure, so the browser, server components and API routes share one rule.
 */

export interface UsernameFacts {
  id: string;
  username?: string | null;
  /** Missing means we cannot tell, and hide the name. */
  email?: string | null;
  is_onboarded?: boolean | null;
  full_name?: string | null;
}

interface ShownOptions {
  /** The signed-in person looking at the page. They see their own username as it is. */
  viewerId?: string | null;
  /** The place shows full names today, so a full name may stand in. */
  showsFullName?: boolean;
}

/** The profile columns the rule needs. Use this for selects on the server. */
export const SHOWN_USERNAME_COLUMNS =
  "id, username, full_name, email, is_onboarded";

const clean = (value: string | null | undefined): string => value?.trim() ?? "";

/** True for `base` itself and for `base_1`, `base_2`, ... */
const isBaseOrNumbered = (name: string, base: string): boolean =>
  base !== "" &&
  name.startsWith(base) &&
  /^(_\d+)?$/.test(name.slice(base.length));

/** Does the username look like the one the sign-up trigger would have made? */
export function looksGenerated(profile: UsernameFacts): boolean {
  const name = clean(profile.username).toLowerCase();
  if (!name) return true;
  // Some sign-in providers hand over the whole email as the preferred username.
  if (name.includes("@")) return true;
  if (isBaseOrNumbered(name, `user_${profile.id.slice(0, 8).toLowerCase()}`)) {
    return true;
  }
  // Not loaded, or an account without an email: we can't tell, so hide it.
  if (!clean(profile.email)) return true;
  const emailName = clean(profile.email).toLowerCase().split("@")[0];
  return isBaseOrNumbered(name, emailName);
}

/** Picked: the onboarding form showed it to them, or it does not look generated. */
export function isUsernamePicked(profile: UsernameFacts): boolean {
  if (!clean(profile.username)) return false;
  return profile.is_onboarded === true || !looksGenerated(profile);
}

/** A neutral name built from the id. Never contains any part of the email. */
export function neutralName(id: string | null | undefined): string {
  const tail = clean(id).replace(/-/g, "").slice(-6);
  return tail ? `สมาชิก ${tail}` : "สมาชิก";
}

/** The username this viewer may see, or null when it is hidden or missing. */
export function visibleUsername(
  profile: UsernameFacts,
  viewerId?: string | null,
): string | null {
  const name = clean(profile.username);
  if (!name) return null;
  const isOwn = !!viewerId && viewerId === profile.id;
  return isOwn || isUsernamePicked(profile) ? name : null;
}

/** The username to print for this viewer. Never empty. */
export function shownUsername(
  profile: UsernameFacts,
  { viewerId, showsFullName = false }: ShownOptions = {},
): string {
  return (
    visibleUsername(profile, viewerId) ??
    ((showsFullName && clean(profile.full_name)) || neutralName(profile.id))
  );
}

/**
 * The same row with a username that is safe to send to this viewer. The two
 * columns that were only read to decide, email and is_onboarded, are dropped.
 */
export function withShownUsername<T extends UsernameFacts>(
  profile: T,
  options: ShownOptions = {},
): Omit<T, "email" | "is_onboarded" | "username"> & { username: string } {
  const {
    email: _email,
    is_onboarded: _onboarded,
    username: _username,
    ...rest
  } = profile;
  return { ...rest, username: shownUsername(profile, options) };
}
