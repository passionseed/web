import { cookies, headers } from "next/headers";

import {
  GATE_OFF_COOKIE,
  GATE_SKIP_COOKIE,
  installGate,
  skippedWall,
  type GateInput,
  type GatePlatform,
} from "@/components/shift/island/install/gate";
import { hasHackathonRegistration } from "@/lib/hackathon/elemental/onboardExempt";
import type { ReadyViewer } from "@/lib/supabase/shift-quests/types";
import { createClient } from "@/utils/supabase/server";

/**
 * Whether a ready player gets the install wall instead of the island, on the
 * server and before the island loads (so a walled visit is not recorded as an
 * open). The rule is components/shift/island/install/gate.ts; this reads the
 * request (user agent, `?gate=off` cookie) and, only when the rule says a
 * wall, asks whether the account holds a live hackathon sign-up (those
 * players are exempt). Any failure means no wall: the island never breaks
 * because of it.
 *
 * Each wall shown, and each "play in the browser for now" tap (the
 * `?gate=skip` open), is logged as one line with the platform only, so the
 * server logs count walls shown against skips; installed launches are the
 * opens recorded with `src=home`.
 */
export async function installWallFor(viewer: ReadyViewer, params: { src?: unknown; gate?: unknown }): Promise<GatePlatform | null> {
  try {
    const [head, jar] = await Promise.all([headers(), cookies()]);
    const input: GateInput = {
      userAgent: head.get("user-agent") ?? "",
      src: params.src,
      gate: params.gate,
      gateOff: jar.get(GATE_OFF_COOKIE)?.value === "off",
      skipped: jar.get(GATE_SKIP_COOKIE)?.value === "skip",
      staff: viewer.me.staff,
      admin: viewer.me.admin === true,
    };
    const skipped = skippedWall(input);
    if (skipped) console.info("[shift-island] install wall skipped:", skipped);
    const platform = installGate(input);
    if (!platform) return null;
    if (await hasHackathonRegistration(await createClient())) return null;
    console.info("[shift-island] install wall shown:", platform);
    return platform;
  } catch {
    return null;
  }
}
