import { postHackathonWebhook } from "@/lib/hackathon/elemental/notify-discord";
import { RFW_STAGES, RFW_TEAM_SIZES, labelOf, type RfwApplication } from "@/lib/rfw/application";
import { siteUrl } from "@/lib/shift/notifyDiscord";

/**
 * Pings the hackathon channel when a Request for Winners application lands.
 * Applicants are mostly minors, so the message carries only what staff need
 * to triage: the contest, the award, the stage and the team size. Names and
 * contact details stay on the admin page.
 */

const EMBED_COLOR = 0xffd57a;
export const RFW_ADMIN_PATH = "/admin/hackathon/rfw";

function truncate(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

export function buildRfwPayload(app: Pick<RfwApplication, "contestName" | "award" | "winYear" | "stage" | "teamSize" | "source">, repeat: boolean) {
  return {
    // User text must never be able to ping @everyone or a role.
    allowed_mentions: { parse: [] as string[] },
    embeds: [
      {
        title: repeat ? "🏆 Request for Winners: ส่งซ้ำ (อีเมลเดิม)" : "🏆 Request for Winners: ใบสมัครใหม่",
        url: `${siteUrl()}${RFW_ADMIN_PATH}`,
        color: EMBED_COLOR,
        fields: [
          { name: "รายการ", value: truncate(app.contestName, 200) },
          { name: "รางวัล", value: `${truncate(app.award, 100)} · ${app.winYear === "older" ? "ก่อน 2567" : app.winYear}`, inline: true },
          { name: "ชั้น", value: labelOf(RFW_STAGES, app.stage), inline: true },
          { name: "ทีม", value: labelOf(RFW_TEAM_SIZES, app.teamSize), inline: true },
          { name: "มาจาก", value: truncate(app.source || "direct", 80), inline: true },
        ],
        timestamp: new Date().toISOString(),
      },
    ],
  };
}

export async function notifyRfwApplication(app: RfwApplication, repeat: boolean): Promise<void> {
  await postHackathonWebhook(buildRfwPayload(app, repeat));
}
