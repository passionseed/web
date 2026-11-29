import { FUNNEL_EVENT_TYPE, FUNNEL_HOSTS, type FunnelRow } from "@/lib/hackathon/elemental/funnel";
import { createAdminClient } from "@/utils/supabase/admin";

/** Supabase returns at most 1000 rows per request, so the rows come a page at a time. */
const PAGE = 1000;

/**
 * Elemental funnel events from hackathon_events, for the admin page only
 * (the caller runs requireAdmin first). Rows hold a random browser id and a
 * step name, no names or contacts.
 *
 * Every row since sinceIso, newest first, up to maxRows. Pages are cut against
 * a fixed end time and a fixed order (created_at, then id), so events stored
 * while the pages load can't shift a row into two pages or out of all of them.
 */
export async function listElementalFunnelRows(sinceIso: string, maxRows = 50000): Promise<FunnelRow[]> {
  const supabase = createAdminClient();
  const untilIso = new Date().toISOString();
  const out: FunnelRow[] = [];
  for (let from = 0; from < maxRows; from += PAGE) {
    const to = Math.min(from + PAGE, maxRows) - 1;
    const { data, error } = await supabase
      .from("hackathon_events")
      .select("event_data, created_at")
      .eq("event_type", FUNNEL_EVENT_TYPE)
      .in("event_data->>host", FUNNEL_HOSTS)
      .gte("created_at", sinceIso)
      .lte("created_at", untilIso)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(from, to);
    if (error) throw error;
    const rows = (data ?? []) as FunnelRow[];
    out.push(...rows);
    if (rows.length < to - from + 1) break;
  }
  return out;
}
