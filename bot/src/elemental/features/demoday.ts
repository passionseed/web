import { Routes } from "discord.js";

import type { ElementalFeature, ElementalRuntime } from "../context";
import { isSnowflake, isUuid } from "../ids";
import { realSleep, withRetry } from "../queue";

/**
 * Demo Day RSVP in the team channels (Angpao, 2026-12-09). Off unless
 * ELEMENTAL_DEMO_DAY=<edition key>, and only in the server of that edition.
 *
 * - Once per invited team: a post in the team's own channel with the form link
 *   and the deadline, pinging that team's members.
 * - Thu 10 Dec 09:00 to 20:00 Bangkok, once per team: a reminder in the same
 *   channel pinging only the members who haven't finished (no answer, or coming
 *   without a parent's signature). In the channel, not by DM: the bot never DMs
 *   students (core.test.ts "no direct messages").
 * - Each post is claimed in elemental_posts first, so a restart never posts twice.
 * - SQL (elemental_bot_demo_day_teams) returns ids only, never names.
 */

export const DEMO_DAY_FORM_URL = "https://www.passionseed.org/hackathon/elemental/demo-day";
export const FN = { teams: "elemental_bot_demo_day_teams" } as const;
export const KIND = { invite: "demo_day_invite", remind: "demo_day_remind" } as const;
const POLL_MS = 5 * 60_000;
const FIRST_MS = 45_000;
const REMIND_FROM = new Date("2026-12-10T09:00:00+07:00").getTime();
const REMIND_UNTIL = new Date("2026-12-10T20:00:00+07:00").getTime();

export function demoDayEdition(env: NodeJS.ProcessEnv = process.env): string | null {
  const v = env.ELEMENTAL_DEMO_DAY?.trim();
  return v ? v : null;
}

export function reminderWindowOpen(now: number): boolean {
  return now >= REMIND_FROM && now < REMIND_UNTIL;
}

/** DRAFT copy. */
export function inviteText(mentions = ""): string {
  return [
    `${mentions ? `${mentions} ` : ""}🎉 ทีมนี้ได้รับเชิญไป **Demo Day** วันเสาร์ที่ 12 ธ.ค. ที่ตึก CSII จุฬาฯ`,
    "งานเริ่ม 13:00 น. มาเตรียมบูธได้ตั้งแต่ 11:00 น. มีขนมและเครื่องดื่มให้ แต่อาหารมื้อหลักต้องเตรียมมาเองนะคะ",
    `ทุกคนในทีมตอบแบบฟอร์มของตัวเอง และให้ผู้ปกครองเซ็นยินยอม ภายในวันพฤหัสบดีที่ 10 ธ.ค. 21:00 น. ค่ะ`,
    DEMO_DAY_FORM_URL,
  ].join("\n");
}

/** DRAFT copy. */
export function reminderText(mentions = ""): string {
  return [
    `${mentions ? `${mentions} ` : ""}เตือนนะคะ แบบฟอร์ม Demo Day ปิดวันนี้ 21:00 น.`,
    "ยังไม่ได้ตอบ หรือผู้ปกครองยังไม่ได้เซ็นยินยอม ทำให้เสร็จที่ลิงก์นี้ได้เลยค่ะ",
    DEMO_DAY_FORM_URL,
  ].join("\n");
}

type TeamRow = { team_id: string; channel_id: string; member_ids: string[]; pending_ids: string[] };

function asTeam(r: Record<string, unknown>): TeamRow | null {
  if (!isUuid(r.team_id) || !isSnowflake(r.channel_id)) return null;
  const ids = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => isSnowflake(x)) : []);
  return { team_id: r.team_id, channel_id: r.channel_id, member_ids: ids(r.member_ids), pending_ids: ids(r.pending_ids) };
}

function codeOf(error: unknown): string {
  const e = error as { code?: unknown; status?: unknown; name?: string } | null;
  return String(e?.code ?? e?.status ?? e?.name ?? "error");
}

async function claimAndPost(rt: ElementalRuntime, guildId: string, kind: string, key: string, channelId: string, content: string, users: string[]): Promise<boolean> {
  const claimed = await rt.api.call<boolean>("elemental_bot_post_claim", guildId, kind, key, null);
  if (!claimed) return false;
  let messageId: string | null = null;
  try {
    const sent = (await withRetry(
      () => rt.client.rest.post(Routes.channelMessages(channelId), { body: { content, allowed_mentions: { parse: [], users: users.slice(0, 20) } } }),
      { maxAttempts: 3, sleep: realSleep },
    )) as { id?: unknown } | null;
    messageId = isSnowflake(sent?.id) ? sent.id : "";
  } catch (error) {
    console.error(`[elemental] demoday: ${kind} post failed (${codeOf(error)})`);
  }
  await rt.api
    .call("elemental_bot_post_mark", guildId, kind, key, messageId === null ? "failed" : "sent", messageId || null)
    .catch((error: unknown) => console.error(`[elemental] demoday: ${kind} not marked (${codeOf(error)})`));
  return messageId !== null;
}

/** One pass over every guild of this edition. */
export async function pollDemoDay(rt: ElementalRuntime, edition: string, now: number = Date.now()): Promise<void> {
  if (!rt.connected()) return;
  for (const guildId of rt.env.guildIds) {
    try {
      const settings = await rt.settings.get(guildId);
      if (settings?.edition !== edition) continue;
      const rows = await rt.api.rows<Record<string, unknown>>(FN.teams, guildId);
      let invites = 0;
      let reminders = 0;
      for (const row of rows) {
        const t = asTeam(row);
        if (!t) continue;
        const everyone = t.member_ids.map((id) => `<@${id}>`).join(" ");
        if (await claimAndPost(rt, guildId, KIND.invite, t.team_id, t.channel_id, inviteText(everyone), t.member_ids)) invites += 1;
        if (reminderWindowOpen(now) && t.pending_ids.length > 0) {
          const mentions = t.pending_ids.map((id) => `<@${id}>`).join(" ");
          if (await claimAndPost(rt, guildId, KIND.remind, t.team_id, t.channel_id, reminderText(mentions), t.pending_ids)) reminders += 1;
        }
      }
      if (invites || reminders) console.log(`[elemental] demoday: ${invites} invite posts, ${reminders} reminders`);
    } catch (error) {
      console.error(`[elemental] demoday: poll failed (${codeOf(error)})`);
    }
  }
}

export const feature: ElementalFeature = {
  name: "demoday",
  start(rt) {
    const edition = demoDayEdition();
    if (!edition) return;
    let running: Promise<void> | null = null;
    const tick = () => {
      if (running) return;
      running = pollDemoDay(rt, edition).finally(() => {
        running = null;
      });
    };
    const first = setTimeout(tick, FIRST_MS);
    const every = setInterval(tick, POLL_MS);
    first.unref?.();
    every.unref?.();
    return async () => {
      clearTimeout(first);
      clearInterval(every);
      await running;
    };
  },
};
