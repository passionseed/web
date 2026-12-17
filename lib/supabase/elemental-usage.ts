import "server-only";

import {
  parseDbHealth,
  parseUsage,
  USAGE_FROM,
  type DbHealthRead,
  type UsageSnapshot,
} from "@/lib/hackathon/elemental/board-usage";
import { createAdminClient } from "@/utils/supabase/admin";

/**
 * Loads the staff board usage page (/admin/hackathon/elemental/usage): two
 * service-role RPCs from migration 20261206020000, both aggregated in SQL, so
 * no raw change rows ever reach the page. Callers must run requireAdmin() first.
 *
 * Before that migration is pushed the functions are missing: the result says
 * so ("needs_migration") instead of failing the page.
 */

export const USAGE_MIGRATION = "20261206020000_elemental_admin_usage";
export const USAGE_RPC = "elemental_admin_usage";
export const DB_HEALTH_RPC = "elemental_admin_db_health";

type Db = Pick<ReturnType<typeof createAdminClient>, "rpc">;
type DbError = { code?: string; message?: string } | null;

/** The RPC does not exist yet: Postgres undefined_function, or PostgREST's schema cache miss. */
export function isMissingFunction(error: DbError): boolean {
  if (!error) return false;
  return (
    ["42883", "PGRST202"].includes(error.code ?? "") ||
    /could not find the function|function .* does not exist/i.test(error.message ?? "")
  );
}

export type UsageResult =
  | { status: "ok"; snapshot: UsageSnapshot }
  | { status: "needs_migration" }
  | { status: "failed" };

export type HealthResult =
  | { status: "ok"; health: DbHealthRead }
  | { status: "needs_migration" }
  | { status: "failed"; readMs: number };

export interface ElementalUsageLoad {
  usage: UsageResult;
  health: HealthResult;
}

async function loadUsage(db: Db, edition: string, now: Date): Promise<UsageResult> {
  try {
    const { data, error } = await db.rpc(USAGE_RPC, {
      p_edition: edition,
      p_from: USAGE_FROM,
      p_now: now.toISOString(),
    });
    if (error) {
      if (isMissingFunction(error)) return { status: "needs_migration" };
      console.error("[elemental usage] usage failed", error.message);
      return { status: "failed" };
    }
    const snapshot = parseUsage(data);
    if (!snapshot) {
      console.error("[elemental usage] usage had an unexpected shape");
      return { status: "failed" };
    }
    return { status: "ok", snapshot };
  } catch (error) {
    console.error("[elemental usage] usage threw", error instanceof Error ? error.message : error);
    return { status: "failed" };
  }
}

async function loadHealth(db: Db, clock: () => number): Promise<HealthResult> {
  const start = clock();
  try {
    const { data, error } = await db.rpc(DB_HEALTH_RPC);
    const readMs = clock() - start;
    if (error) {
      if (isMissingFunction(error)) return { status: "needs_migration" };
      console.error("[elemental usage] db health failed", error.message);
      return { status: "failed", readMs };
    }
    const health = parseDbHealth(data, readMs);
    return health ? { status: "ok", health } : { status: "failed", readMs };
  } catch (error) {
    console.error("[elemental usage] db health threw", error instanceof Error ? error.message : error);
    return { status: "failed", readMs: clock() - start };
  }
}

/** Both reads at once; each fails on its own. */
export async function loadElementalUsage(
  edition: string,
  now: Date,
  db: Db = createAdminClient(),
  clock: () => number = () => performance.now(),
): Promise<ElementalUsageLoad> {
  const [usage, health] = await Promise.all([loadUsage(db, edition, now), loadHealth(db, clock)]);
  return { usage, health };
}
