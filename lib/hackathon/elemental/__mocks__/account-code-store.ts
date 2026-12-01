/**
 * In-memory stand-in for account-code-store.ts, for route tests:
 * `jest.mock("@/lib/hackathon/elemental/account-code-store")`. Same rules as
 * the table: random codes, keyed hashes, ten minutes, spent once.
 */
import { CODE_TTL_MS, accountCodeSecret, codeDigest, codeSubject, newAccountCode, type CodeCheck } from "../account-code";

type Challenge = { subject: string; digest: string; expiresAt: number; consumedAt: number | null };

export const challenges: Challenge[] = [];

export function resetChallenges(): void {
  challenges.length = 0;
}

export async function issueAccountCode(scope: string, email: string, now: Date = new Date()): Promise<string> {
  const secret = accountCodeSecret();
  if (!secret) throw new Error("no secret");
  const code = newAccountCode();
  const subject = codeSubject(scope, email, secret);
  challenges.push({ subject, digest: codeDigest(subject, code, secret), expiresAt: now.getTime() + CODE_TTL_MS, consumedAt: null });
  return code;
}

export async function consumeAccountCode(scope: string, email: string, code: string, now: Date = new Date()): Promise<CodeCheck> {
  const secret = accountCodeSecret();
  if (!secret) return "wrong";
  const subject = codeSubject(scope, email, secret);
  const digest = codeDigest(subject, code, secret);
  const mine = challenges.filter((c) => c.subject === subject && c.digest === digest);
  const live = mine.find((c) => c.consumedAt === null && c.expiresAt > now.getTime());
  if (live) {
    live.consumedAt = now.getTime();
    return "ok";
  }
  return mine.length ? "expired" : "wrong";
}
