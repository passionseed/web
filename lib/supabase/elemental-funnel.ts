import { FUNNEL_EVENT_TYPE, FUNNEL_HOSTS, type FunnelRow } from "@/lib/hackathon/elemental/funnel";
import { createAdminClient } from "@/utils/supabase/admin";

/**
 * Elemental funnel events from hackathon_events, for the admin page only
 * (the caller runs requireAdmin first). Rows hold a random browser id and a
 * step name, no names or contacts.
 *
 * Supabase returns at most 1000 rows per request whatever `.limit()` says, so
 * this pages through them. A single request used to cut the funnel to the
 * newest 1000 events (about the last day and a half), which made the early
 * steps and "Signed up" far too low.
 */
export const FUNNEL_PAGE_SIZE = 1000;

export async function listElementalFunnelRows(sinceIso: string, limit = 50000): Promise<FunnelRow[]> {
  const supabase = createAdminClient();
  const rows: FunnelRow[] = [];
  for (let from = 0; rows.length < limit; from += FUNNEL_PAGE_SIZE) {
    const { data, error } = await supabase
      .from("hackathon_events")
      .select("event_data, created_at")
      .eq("event_type", FUNNEL_EVENT_TYPE)
      .in("event_data->>host", FUNNEL_HOSTS)
      .gte("created_at", sinceIso)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(from, from + FUNNEL_PAGE_SIZE - 1);
    if (error) throw error;
    rows.push(...((data ?? []) as FunnelRow[]));
    if (!data || data.length < FUNNEL_PAGE_SIZE) break;
  }
  return rows.slice(0, limit);
}
