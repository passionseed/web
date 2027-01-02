import { dateOfBirthProblem, requiresGuardianConsent } from "@/lib/profile-completion";

/**
 * A birth date that says 18 or under is not changed by the person themselves:
 * the parent's approval rests on it. A real mistake is fixed by our team.
 */
export function birthDateIsFixed(stored: string | null | undefined): boolean {
  return Boolean(stored && !dateOfBirthProblem(stored) && requiresGuardianConsent(stored));
}
