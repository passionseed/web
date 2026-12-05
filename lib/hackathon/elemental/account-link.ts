import "server-only";

import { Resend } from "resend";
import { sendTransactional } from "@/lib/email/brevo-fallback";

import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { SHIFT_PAYMENT } from "@/lib/content/shift-cohort";
import { createAdminClient } from "@/utils/supabase/admin";

import { CODE_TTL_MS } from "./account-code";

/**
 * Server side of "no Discord? get a code by email" on a paid Elemental
 * sign-up page. The code only ever goes to the email the sign-up was made
 * with (contact_email), never to an address someone types, so a pay link
 * can't be turned into a login for somebody else's address.
 *
 * Supabase sends no email here (production has no custom SMTP): the code goes
 * out through Resend, and the session comes from an admin magic link that is
 * never emailed, verified on the server once the code checks out.
 */

export type AccountRow = {
  id: string;
  status: string;
  userId: string | null;
  contactEmail: string | null;
  linkedAt: string | null;
  /** The Discord linked to the sign-up (discord_user_id), or null. */
  discordUserId: string | null;
  /** Only from paidRowsForEmail, read after a code checks out ("ไม่ใช่ Discord ของคุณ?" from the home). Never sent to a browser before that. */
  payToken?: string | null;
};

export async function loadAccountRow(token: string): Promise<AccountRow | null> {
  const { data, error } = await createAdminClient()
    .from("hackathon_event_registrations")
    .select("id, status, user_id, contact_email, linked_at, discord_user_id")
    .eq("pay_token", token)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return {
    id: data.id,
    status: data.status,
    userId: data.user_id,
    contactEmail: data.contact_email ? String(data.contact_email).trim().toLowerCase() : null,
    linkedAt: data.linked_at,
    discordUserId: data.discord_user_id ?? null,
  };
}

/** Paid sign-ups made with this email, for signing in from the home without a pay link. */
export async function paidRowsForEmail(eventSlug: string, email: string): Promise<AccountRow[]> {
  const { data, error } = await createAdminClient()
    .from("hackathon_event_registrations")
    .select("id, status, user_id, contact_email, linked_at, discord_user_id, pay_token")
    .eq("event_slug", eventSlug)
    .eq("status", "paid")
    .eq("contact_email", email.trim().toLowerCase())
    .limit(5);
  if (error) throw error;
  return (data ?? []).map((d) => ({
    id: d.id,
    status: d.status,
    userId: d.user_id,
    contactEmail: d.contact_email ? String(d.contact_email).trim().toLowerCase() : null,
    linkedAt: d.linked_at,
    discordUserId: d.discord_user_id ?? null,
    payToken: d.pay_token ?? null,
  }));
}

export function accountCodeEmailContent(code: string) {
  const minutes = Math.round(CODE_TTL_MS / 60000);
  const subject = `รหัสเข้า ${ELEMENTAL.edition} Hackathon: ${code}`;
  const lead = `รหัสเข้างานคือ ${code} ใส่ในหน้าที่ขอรหัสได้เลย ใช้ได้ ${minutes} นาที`;
  const outro = `ถ้าไม่ได้ขอ ไม่ต้องทำอะไร มีคำถามทักไลน์ ${SHIFT_PAYMENT.lineId}`;
  return {
    subject,
    text: [lead, outro].join("\n\n"),
    html: `<p>รหัสเข้างานคือ</p><p style="font-size:28px;font-weight:700;letter-spacing:6px">${code}</p><p>ใส่ในหน้าที่ขอรหัสได้เลย ใช้ได้ ${minutes} นาที</p><p>${outro}</p>`,
  };
}

/** "unavailable" when Resend isn't set up on this deployment. */
export async function sendAccountCodeEmail(to: string, code: string): Promise<"sent" | "unavailable" | "failed"> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return "unavailable";
  const from = process.env.RESEND_FROM_EMAIL || "hi@noreply.passionseed.org";
  try {
    const message = {
      from: `PassionSeed <${from}>`,
      to: [to],
      replyTo: "hi@passionseed.org",
      ...accountCodeEmailContent(code),
    };
    const { error } = await sendTransactional(message, () => new Resend(apiKey).emails.send(message));
    if (error) {
      console.error("[elemental account] code email failed", error.message);
      return "failed";
    }
    return "sent";
  } catch (error) {
    console.error("[elemental account] code email failed", error instanceof Error ? error.message : error);
    return "failed";
  }
}

const alreadyRegistered = (error: { code?: string; status?: number; message?: string }) =>
  error.code === "email_exists" || error.status === 422 || /already (been )?registered/i.test(error.message ?? "");

/**
 * The PassionSeed account for this address (made now if there is none) and a
 * one-time token that signs into it. Looks the user up through generateLink,
 * not listUsers, which only pages through the first 1000.
 */
export async function accountLoginFor(email: string): Promise<{ userId: string; tokenHash: string }> {
  const admin = createAdminClient().auth.admin;
  const created = await admin.createUser({ email, email_confirm: true });
  if (created.error && !alreadyRegistered(created.error)) throw created.error;
  const { data, error } = await admin.generateLink({ type: "magiclink", email });
  if (error) throw error;
  if (!data.user?.id || !data.properties?.hashed_token) throw new Error("generateLink returned no user or token");
  return { userId: data.user.id, tokenHash: data.properties.hashed_token };
}

/**
 * Why a code that checks out still can't sign in: the sign-up is held by an
 * account with another email. "linked_discord" when that account signs in
 * with Discord (a student who linked on the pay page, then tried the email
 * code), so the page can point at the Discord button; "taken" otherwise.
 * Null when the account for `email` itself holds it, or nobody does.
 *
 * Asked before accountLoginFor, which makes an account for the address when
 * there is none: a sign-up held elsewhere must not leave an empty account behind.
 */
export async function heldElsewhere(holderIds: string[], email: string): Promise<"taken" | "linked_discord" | null> {
  if (!holderIds.length) return null;
  const admin = createAdminClient().auth.admin;
  const holders = await Promise.all(
    holderIds.map(async (id) => {
      const { data, error } = await admin.getUserById(id);
      // An account deleted since it linked holds nothing we can point at: "taken".
      if (error?.status === 404) return null;
      if (error) throw error;
      return data.user;
    }),
  );
  const target = email.trim().toLowerCase();
  if (holders.some((u) => u?.email?.trim().toLowerCase() === target)) return null;
  const discord = holders.some((u) => u?.identities?.some((i) => i.provider === "discord") || u?.app_metadata?.providers?.includes("discord"));
  return discord ? "linked_discord" : "taken";
}

/**
 * Link the sign-up to the account, as the Discord callback does: only when it
 * has no account yet or already has this one. False means another account
 * holds it.
 *
 * Compare-and-set on the row as read, with plain eq/is filters only, never
 * or=: PostgREST before 14.4 re-applies an or= filter to the RETURNING row
 * and fails with 42703 (supabase/supabase#47283), which broke every Discord
 * link on 29-30 Nov 2026 (#464).
 */
export async function linkRegistrationToUser(
  row: Pick<AccountRow, "id" | "linkedAt" | "userId">,
  userId: string,
): Promise<boolean> {
  if (row.userId && row.userId !== userId) return false;
  const db = createAdminClient();
  const claim = db
    .from("hackathon_event_registrations")
    .update({ user_id: userId, linked_at: row.linkedAt ?? new Date().toISOString() })
    .eq("id", row.id)
    .eq("status", "paid");
  const { data, error } = await (row.userId ? claim.eq("user_id", row.userId) : claim.is("user_id", null))
    .select("id")
    .maybeSingle();
  if (error) throw error;
  if (data) return true;
  // The row changed between the read and the write: a second request for this
  // same account (two tabs) may have linked it first, which is fine.
  const { data: fresh, error: freshError } = await db
    .from("hackathon_event_registrations")
    .select("user_id, status")
    .eq("id", row.id)
    .maybeSingle();
  if (freshError) throw freshError;
  return fresh?.status === "paid" && fresh.user_id === userId;
}
