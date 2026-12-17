import { createHmac } from "node:crypto";

/**
 * The private link a student shares with a parent to sign the Demo Day consent.
 * A permalink per student, like the hackathon parent link (parent-link.ts), but
 * with its own label, so one link can never be used as the other.
 */
const LABEL = "elemental-demo-day-parent:v1";

export function demoDayParentToken(memberId: string, key: string | undefined = process.env.SUPABASE_SERVICE_ROLE_KEY): string {
  if (!key) throw new Error("SUPABASE_SERVICE_ROLE_KEY is not set: Demo Day parent links can't be made.");
  if (!memberId) throw new Error("A Demo Day parent link needs the student.");
  return createHmac("sha256", key).update(`${LABEL}:${memberId}`).digest("base64url");
}

export const DEMO_DAY_PARENT_PATH = "/hackathon/elemental/demo-day/parent";

export function demoDayParentLink(origin: string, memberId: string): string {
  return `${origin.replace(/\/$/, "")}${DEMO_DAY_PARENT_PATH}/${demoDayParentToken(memberId)}`;
}
