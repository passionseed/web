import { timingSafeEqual } from "node:crypto";

/**
 * The bot calls the web with the shared ELEMENTAL_QA_SECRET (x-elemental-qa-secret
 * or Authorization: Bearer), as for the owner Q&A feed. Compared in constant time.
 */
export function botSecretCheck(request: Request): "ok" | "unauthorized" | "not_configured" {
  const secret = process.env.ELEMENTAL_QA_SECRET;
  if (!secret) return "not_configured";
  const given = request.headers.get("x-elemental-qa-secret") ?? request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  const a = Buffer.from(given);
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b) ? "ok" : "unauthorized";
}
