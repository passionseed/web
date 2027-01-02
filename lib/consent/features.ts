/**
 * What a person is about to do when we ask for a birth date and, when they are
 * 18 or under, a parent's approval. Logging in, reading and clicking never ask
 * (PS-377). Shared by the server check and the dialog, so keep it free of
 * server imports.
 */
export const CONSENT_FEATURES = [
  "ai",
  "north_star",
  "direction_finder",
  "reflection",
  "project",
  "community",
  "profile",
  "message",
  "upload",
  "payment",
] as const;

export type ConsentFeature = (typeof CONSENT_FEATURES)[number];

/** The `code` an API route or server action answers with when it has to ask first. */
export const CONSENT_REQUIRED = "consent_required";

/** What is still missing from this person's record. */
export type ConsentNeeds = { birthDate: boolean; guardian: boolean };

export function isConsentFeature(value: unknown): value is ConsentFeature {
  return CONSENT_FEATURES.includes(value as ConsentFeature);
}
