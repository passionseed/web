import type { SupabaseClient } from "@supabase/supabase-js";

import { FUNNEL_HOSTS } from "@/lib/hackathon/elemental/funnel";
import { RFW_EVENT_TYPE, type RfwFunnelRow } from "@/lib/shift/rfwFunnel";

/**
 * Request for Winners funnel events from hackathon_events, for the admin page
 * only (the caller runs requireAdmin first). Rows hold a random browser id, a
 * step and where the visit came from; no names or contacts. Pages through
 * every row, since Supabase returns at most 1000 per request.
 */
const PAGE_SIZE = 1000;

export async function listRfwFunnelRows(
  supabase: SupabaseClient,
  sinceIso: string,
  limit = 50000,
): Promise<RfwFunnelRow[]> {
  const rows: RfwFunnelRow[] = [];
  for (let from = 0; rows.length < limit; from += PAGE_SIZE) {
    const { data, error } = await supabase
      .from("hackathon_events")
      .select("event_data, created_at")
      .eq("event_type", RFW_EVENT_TYPE)
      .in("event_data->>host", FUNNEL_HOSTS)
      .gte("created_at", sinceIso)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(from, from + PAGE_SIZE - 1);
    if (error) throw error;
    rows.push(...((data ?? []) as RfwFunnelRow[]));
    if (!data || data.length < PAGE_SIZE) break;
  }
  return rows.slice(0, limit);
}
