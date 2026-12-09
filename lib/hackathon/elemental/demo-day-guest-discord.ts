/**
 * Tell staff on Discord when someone signs up as a Demo Day guest (Big, 2026-12-09:
 * "when anyone reg, send in discord").
 *
 * The PassionSeed bot posts in #admin-chat on the Passion Seed server, the staff channel
 * `ping-angpao` already uses. It reuses DISCORD_BOT_TOKEN, so there is no new secret.
 *
 * Privacy: staff see the name, organisation, guest type, head count and the no-photo
 * sticker, the same as the name tags. Never the email, phone or wish. Mentions are off,
 * so a name like "@everyone" can't ping anyone. A Discord failure never blocks the
 * sign-up: the guest is already saved, and the staff list at /admin/hackathon/guests
 * is the record.
 */

import { GUEST_TYPE_LABELS, type GuestInput } from "./demo-day-guests";

/** #admin-chat, Passion Seed server. Override with DEMO_DAY_GUESTS_DISCORD_CHANNEL_ID. */
export const ADMIN_CHAT_CHANNEL_ID = "1289134224624058398";

const STAFF_LIST_URL = "https://www.passionseed.org/admin/hackathon/guests";
const DISCORD_API = "https://discord.com/api/v10";
const TIMEOUT_MS = 4000;

/**
 * Text typed on a public form, made inert: markdown escaped, no mentions (`@`, `<@id>`,
 * `<#channel>`), and no clickable links, so a name can't phish staff with a URL.
 */
function plain(text: string): string {
  return text
    .replace(/([\\`*_~|<>#\[\]()])/g, "\\$1")
    .replace(/@/g, "@\u200b")
    .replace(/:\/\//g, ":\u200b//");
}

/** The post's text. Pure, for tests. */
export function guestDiscordMessage(input: GuestInput): string {
  const heads = 1 + input.companions.length;
  const who = [plain(input.name), input.organisation ? plain(input.organisation) : null].filter(Boolean).join(" · ");
  const type = GUEST_TYPE_LABELS[input.guestType].th;
  const noPhoto = input.photoOk ? "" : " · ขอไม่ถ่ายภาพ";
  return [
    `🎟️ Demo Day มีคนลงทะเบียนใหม่: **${who}**`,
    `${type} · ${heads} คน${noPhoto}`,
    `รายชื่อทั้งหมด: <${STAFF_LIST_URL}>`,
  ].join("\n");
}

/** Posts one fixed-format line to the staff channel. Never throws. */
async function postToStaff(content: string): Promise<"sent" | "skipped" | "failed"> {
  const token = process.env.DISCORD_BOT_TOKEN;
  if (!token) return "skipped";
  const channel = process.env.DEMO_DAY_GUESTS_DISCORD_CHANNEL_ID || ADMIN_CHAT_CHANNEL_ID;
  try {
    const res = await fetch(`${DISCORD_API}/channels/${channel}/messages`, {
      method: "POST",
      headers: { Authorization: `Bot ${token}`, "Content-Type": "application/json" },
      // flags 4 = SUPPRESS_EMBEDS: no link previews.
      body: JSON.stringify({ content, allowed_mentions: { parse: [] }, flags: 4 }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (res.ok) return "sent";
    console.error("[demo day guests] discord post failed", res.status);
    return "failed";
  } catch (error) {
    console.error("[demo day guests] discord post failed", error instanceof Error ? error.name : "error");
    return "failed";
  }
}

/** Post one sign-up to the staff channel. Never throws. Logs no form data. */
export async function notifyGuestSignup(input: GuestInput): Promise<"sent" | "skipped" | "failed"> {
  return postToStaff(guestDiscordMessage(input));
}

export const CONFIRM_CAP_MESSAGE = `⚠️ Demo Day: ส่งอีเมลยืนยันครบโควตาชั่วโมงนี้แล้ว อาจมีคนยิงฟอร์มรัว ๆ ผู้ลงทะเบียนชั่วโมงนี้จะไม่ได้อีเมลยืนยัน (ยังลงทะเบียนได้ปกติ และจะได้อีเมลเตือนวันศุกร์) เช็กรายชื่อ: <${STAFF_LIST_URL}>`;

/** Tells staff the hourly confirmation cap tripped, so a flood is seen, not silent. */
export async function notifyConfirmCapReached(): Promise<"sent" | "skipped" | "failed"> {
  return postToStaff(CONFIRM_CAP_MESSAGE);
}
