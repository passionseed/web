import { createHmac } from "node:crypto";

/**
 * A parent's link is a permalink (Big, 2026-12-06): the same child and the
 * same parent address always get the same token, so sending the email again,
 * by the student or by staff, never kills a link the parent already has.
 * Before this, every resend replaced the token, and parents who opened an
 * older email in the same Gmail thread saw "ลิงก์หมดอายุ".
 *
 * The token is an HMAC of the member and the address, keyed with the
 * service-role key, which only the server holds; the database stores only its
 * sha256, as before. A new address gives a new token, so a link sent to a
 * mistyped address stops working once the student corrects it.
 */
const LABEL = "elemental-parent-link:v1";

/**
 * Stands in for the address when the student opens or shares the link
 * themselves and no parent address is on file (Big, 2026-12-10). Not an
 * email, so it can never equal a real address's link.
 */
export const SHARED_LINK = "shared-by-student";

export function parentLinkToken(
  memberId: string,
  parentEmail: string,
  key: string | undefined = process.env.SUPABASE_SERVICE_ROLE_KEY,
): string {
  if (!key) throw new Error("SUPABASE_SERVICE_ROLE_KEY is not set: parent links can't be made.");
  if (!memberId || !parentEmail) throw new Error("A parent link needs the member and the parent's address.");
  return createHmac("sha256", key)
    .update(`${LABEL}:${memberId}:${parentEmail.trim().toLowerCase()}`)
    .digest("base64url");
}
