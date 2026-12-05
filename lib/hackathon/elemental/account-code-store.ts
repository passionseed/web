import "server-only";

import { createAdminClient } from "@/utils/supabase/admin";

import { CODE_TTL_MS, accountCodeSecret, codeDigest, codeSubject, newAccountCode, type CodeCheck } from "./account-code";

/**
 * The email code's challenges (account-code.ts): one row per code sent, in
 * hackathon_account_code_challenges, which only the service role reads.
 */

const TABLE = "hackathon_account_code_challenges";

function secretOrThrow(): string {
  const secret = accountCodeSecret();
  if (!secret) throw new Error("Missing ELEMENTAL_ACCOUNT_CODE_SECRET or SUPABASE_SERVICE_ROLE_KEY");
  return secret;
}

/** A new code for this scope and email, stored as a challenge. Returns the code for the email. */
export async function issueAccountCode(scope: string, email: string, now: Date = new Date()): Promise<string> {
  const secret = secretOrThrow();
  const code = newAccountCode();
  const subject = codeSubject(scope, email, secret);
  const { error } = await createAdminClient()
    .from(TABLE)
    .insert({
      subject_hash: subject,
      code_hash: codeDigest(subject, code, secret),
      expires_at: new Date(now.getTime() + CODE_TTL_MS).toISOString(),
    });
  if (error) throw new Error(`account code insert failed: ${error.message}`);
  return code;
}

/**
 * Spends the code if it's live: "ok" once, in one conditional UPDATE, so two
 * tries racing with the same code can't both pass. A code already spent or
 * past its time is "expired"; one never sent for this scope and email is
 * "wrong".
 */
export async function consumeAccountCode(
  scope: string,
  email: string,
  code: string,
  now: Date = new Date(),
): Promise<CodeCheck> {
  const secret = accountCodeSecret();
  if (!secret) return "wrong";
  const subject = codeSubject(scope, email, secret);
  const digest = codeDigest(subject, code, secret);
  const stamp = now.toISOString();
  const db = createAdminClient();
  const { data, error } = await db
    .from(TABLE)
    .update({ consumed_at: stamp })
    .eq("subject_hash", subject)
    .eq("code_hash", digest)
    .is("consumed_at", null)
    .gt("expires_at", stamp)
    .select("id");
  if (error) throw new Error(`account code check failed: ${error.message}`);
  if ((data?.length ?? 0) > 0) return "ok";
  const { data: seen, error: seenError } = await db
    .from(TABLE)
    .select("id")
    .eq("subject_hash", subject)
    .eq("code_hash", digest)
    .limit(1);
  if (seenError) throw new Error(`account code lookup failed: ${seenError.message}`);
  return (seen?.length ?? 0) > 0 ? "expired" : "wrong";
}
