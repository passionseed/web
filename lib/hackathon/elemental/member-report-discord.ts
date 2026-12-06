import "server-only";

import { plotLabel } from "@/components/hackathon/elemental/island/model";
import { discordBotToken } from "@/lib/discord/guildJoin";
import { ELEMENTAL_EVENT_EDITION } from "@/lib/supabase/elemental";
import { createAdminClient } from "@/utils/supabase/admin";

import { staffReportLine, type ReportReason } from "./member-report";

const SNOWFLAKE = /^\d{5,25}$/;

/**
 * Tells staff in Discord that a student reported a teammate: one message in
 * the staff channel the bot's 📣 Call staff uses (mirror, else #reports),
 * pinging Host and Safety, with the team, its plot, the reason and a link to
 * the admin page. Never a name or the note (lib/hackathon/elemental/member-report.ts).
 * Sent with the PassionSeed bot, as the kit decisions are. Returns false on
 * any failure (no token, no channel, Discord refused); the report is saved
 * either way and shows on the admin page. Logs only the HTTP status.
 */
export async function notifyStaffOfMemberReport(input: {
  teamId: string;
  teamName: string;
  reason: ReportReason;
  adminUrl: string;
}): Promise<boolean> {
  const token = discordBotToken();
  if (!token) return false;
  try {
    const db = createAdminClient();
    const [settings, island] = await Promise.all([
      db.from("elemental_settings").select("role_ids, channel_ids").eq("edition", ELEMENTAL_EVENT_EDITION).maybeSingle(),
      db
        .from("elemental_teams")
        .select("slot, element, project_name")
        .eq("edition", ELEMENTAL_EVENT_EDITION)
        .eq("hackathon_team_id", input.teamId)
        .in("status", ["pending", "channel_pending", "active"])
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
    ]);
    if (settings.error || !settings.data) return false;
    const channels = (settings.data.channel_ids ?? {}) as Record<string, unknown>;
    const roles = (settings.data.role_ids ?? {}) as Record<string, unknown>;
    const channelId = [channels.mirror, channels.reports].find((id): id is string => typeof id === "string" && SNOWFLAKE.test(id));
    if (!channelId) {
      console.error("[member report] staff ping not sent (no_staff_channel)");
      return false;
    }
    const pingRoles = [roles.host, roles.safety].filter((id): id is string => typeof id === "string" && SNOWFLAKE.test(id));
    const team = island.error ? null : island.data;
    const content = staffReportLine({
      pings: pingRoles.map((id) => `<@&${id}>`).join(" "),
      teamName: team?.project_name || input.teamName,
      plot: typeof team?.slot === "number" ? plotLabel(team.slot) : null,
      element: team?.element ?? null,
      reason: input.reason,
      adminUrl: input.adminUrl,
    });
    const res = await fetch(`https://discord.com/api/v10/channels/${channelId}/messages`, {
      method: "POST",
      headers: { Authorization: `Bot ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ content, allowed_mentions: { parse: [], roles: pingRoles } }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) console.error(`[member report] staff ping failed: ${res.status}`);
    return res.ok;
  } catch {
    console.error("[member report] staff ping failed: network");
    return false;
  }
}
