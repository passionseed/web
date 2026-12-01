import type { User } from "@supabase/supabase-js";

import { soloSignUp } from "./research";

/**
 * A student must not be able to sign as their own parent by typing an
 * address of their own (security review of #451). Full identity checks are
 * out of scope; this refuses the addresses we know are the student's:
 *   - the email of the account they're signed in with,
 *   - any email on that account's identities (Discord's, when Discord gave one),
 *   - the sign-up's contact email, when it's the student's: it's one of the
 *     above, or the sign-up's account was made from it with the email code and
 *     the student is on Discord's second account (#455), or it's a group
 *     sign-up, where it belongs to whoever signed the group up.
 * On a one-person sign-up the contact email may well be the parent's (a
 * parent filling in the form), so it isn't refused on its own.
 */

type SignedIn = Pick<User, "id" | "email" | "identities">;
type SignUp = { userId: string | null; contactEmail: string | null; memberCount: number; members: readonly unknown[] };

const norm = (email: unknown) => (typeof email === "string" ? email.trim().toLowerCase() : "");

export function studentEmails(user: SignedIn): Set<string> {
  const emails = new Set<string>();
  const add = (email: unknown) => {
    const e = norm(email);
    if (e.includes("@")) emails.add(e);
  };
  add(user.email);
  for (const identity of user.identities ?? []) add((identity.identity_data as { email?: unknown } | undefined)?.email);
  return emails;
}

export function parentEmailIsStudents(parentEmail: string, user: SignedIn, reg: SignUp): boolean {
  const parent = norm(parentEmail);
  const own = studentEmails(user);
  if (own.has(parent)) return true;
  const contact = norm(reg.contactEmail);
  if (!contact || contact !== parent) return false;
  const viaSecondAccount = Boolean(reg.userId && reg.userId !== user.id);
  return viaSecondAccount || !soloSignUp(reg);
}

/** "example.com": all a log line keeps of a parent's address. */
export function emailDomain(email: string | null | undefined): string {
  const domain = norm(email).split("@")[1];
  return domain || "unknown";
}
