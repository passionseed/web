import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";

import { buddyPassState, type BuddyPassSender } from "./buddy-pass";
import { ELEMENTAL_DISCORD_BUTTON_TH, elementalJoinPath } from "./discordLink";
import { inviteAsk } from "./team-invite";
import { teamSpotsLeft, type TeamSeatRow } from "./team-seats";
import { closesTh } from "./unpaid-reminder";

/**
 * Nudge paid Elemental sign-ups that haven't connected Discord. Linking was
 * broken from 29 Nov until web PR #464 went live on 30 Nov, and the Island
 * only seats linked students, so everyone paid and unlinked gets one email
 * with their own seat page link. The same email asks for a teammate where the
 * seat page can bring one: an open seat in their team, or an unused buddy pass.
 *
 * Like the unpaid reminder (unpaid-reminder.ts), the email holds only the
 * link and a count: no name, no team name, no school, nothing anyone typed.
 */

/** The columns the script reads for each paid sign-up. Never print them: they hold a contact address. */
export type NudgeRow = {
  id: string;
  pay_token: string;
  status: string;
  user_id: string | null;
  /** The linked Discord; the "room" kind picks on this, not on user_id. */
  discord_user_id: string | null;
  contact_email: string | null;
  amount_baht: number;
  member_count: number;
  team_id: string | null;
  buddy_pass_code: string | null;
  buddy_pass_from_registration_id: string | null;
};

/** Every sign-up of the event, paid or not, as the seat and pass counts need it. No contact columns. */
export type NudgeSignUp = {
  id: string;
  status: string;
  member_count: number;
  created_at: string;
  team_joined_at: string | null;
  team_id: string | null;
  buddy_pass_from_registration_id: string | null;
};

/** The same seat row the paid page counts with (toSeatRow in lib/supabase/hackathon-event-registrations.ts). */
const toSeatRow = (s: NudgeSignUp): TeamSeatRow => ({
  id: s.id,
  status: s.status as TeamSeatRow["status"],
  memberCount: s.member_count,
  joinedAt: s.team_joined_at ?? s.created_at,
});

/** What picks a sign-up's line, worked out from every sign-up of the event. */
export type NudgeContext = {
  /** Team id to seats left, counted as the paid page counts them. */
  spotsLeft: ReadonlyMap<string, number>;
  /** Registration ids whose buddy pass a friend's sign-up (not cancelled) already holds. */
  claimedPasses: ReadonlySet<string>;
};

export function nudgeContext(signUps: readonly NudgeSignUp[], maxSize: number = ELEMENTAL.maxGroupSize, now: Date = new Date()): NudgeContext {
  const byTeam = new Map<string, NudgeSignUp[]>();
  const claimedPasses = new Set<string>();
  for (const s of signUps) {
    if (s.team_id) byTeam.set(s.team_id, [...(byTeam.get(s.team_id) ?? []), s]);
    if (s.buddy_pass_from_registration_id && s.status !== "cancelled") claimedPasses.add(s.buddy_pass_from_registration_id);
  }
  const spotsLeft = new Map([...byTeam].map(([id, team]) => [id, teamSpotsLeft(team.map(toSeatRow), maxSize, now)]));
  return { spotsLeft, claimedPasses };
}

/**
 * Which line a sign-up gets:
 * - solo-with-pass: paid ฿199 alone and nobody has used their ฿99 buddy pass yet;
 * - team-open: in a team with a seat left; ask is how many friends to bring (1 or 2);
 * - team-full: everyone else, Discord only (a full team, or no team and no pass to give).
 */
export type NudgeVariant = { name: "solo-with-pass" } | { name: "team-open"; ask: number } | { name: "team-full" };
export type NudgeVariantName = NudgeVariant["name"];
export const NUDGE_VARIANTS: readonly NudgeVariantName[] = ["team-open", "solo-with-pass", "team-full"];

export function nudgeVariant(r: NudgeRow, ctx: NudgeContext): NudgeVariant {
  const sender: BuddyPassSender = {
    status: r.status as BuddyPassSender["status"],
    memberCount: r.member_count,
    amountBaht: r.amount_baht,
    fromRegistrationId: r.buddy_pass_from_registration_id,
  };
  // As on the seat page (loadOwnBuddyPass): a pass shows only with a code.
  if (r.buddy_pass_code && buddyPassState(sender, ctx.claimedPasses.has(r.id)) === "available") return { name: "solo-with-pass" };
  const ask = inviteAsk(r.team_id ? (ctx.spotsLeft.get(r.team_id) ?? 0) : 0);
  return ask > 0 ? { name: "team-open", ask } : { name: "team-full" };
}

export type Nudge = { to: string; payToken: string; variant: NudgeVariant };

/**
 * first / reminder: before the opening (1-3 Dec), for sign-ups with no account.
 * room: once the event runs (5 Dec on), for every paid sign-up with no linked
 * Discord, account or not: they are the students who cannot see a team room.
 */
export type NudgeKind = "first" | "reminder" | "room";

/** Paid, not linked, with an address: one email per sign-up (each has its own seat page). */
export function pickDiscordNudges(rows: readonly NudgeRow[], ctx: NudgeContext, kind: NudgeKind = "first"): Nudge[] {
  const seen = new Set<string>();
  const nudges: Nudge[] = [];
  for (const r of rows) {
    const linked = kind === "room" ? r.discord_user_id : r.user_id;
    if (r.status !== "paid" || linked || !r.contact_email?.includes("@")) continue;
    if (seen.has(r.pay_token)) continue;
    seen.add(r.pay_token);
    nudges.push({ to: r.contact_email.trim(), payToken: r.pay_token, variant: nudgeVariant(r, ctx) });
  }
  return nudges;
}

/** The two subjects drafted for solo-with-pass: Big's line (default), or the pass's own label. */
export type BuddySubject = "owe" | "pass";

// The copy is from elemental-push-1-3dec/drafts-th.md, section (a) (1 Dec 2026),
// which notes where each phrase already appears on the site or in a sent email.
// One open call for Angpao there: คุณ or น้อง (the drafts use คุณ).
const PRESS = `เปิดหน้าที่นั่งของคุณ แล้วกด "${ELEMENTAL_DISCORD_BUTTON_TH}"`;
const OPENS = "ก่อนเปิดงานศุกร์ 4 ธ.ค. 19:00";
const TEAM_PRICE = `คนละ ฿${ELEMENTAL.groupPriceBaht}`;

function firstCopy(variant: NudgeVariant, buddySubject: BuddySubject): { subject: string; lines: string[] } {
  switch (variant.name) {
    case "team-open":
      return {
        subject: `${OPENS}: เข้า Discord และชวนเพื่อนเข้าทีม ${TEAM_PRICE}`,
        lines: [
          `${PRESS} ระบบพาเข้ากลุ่มของงานให้เลย แล้วชวนเพื่อน ${variant.ask} คนเข้าทีม ${TEAM_PRICE} ปิดรับสมัคร ${closesTh()}`,
        ],
      };
    case "solo-with-pass":
      return {
        subject: buddySubject === "pass" ? `บัตรเพื่อน ฿${ELEMENTAL.buddyPriceBaht} [เหลือ 1/1]` : "เพื่อนคุณต้องเลี้ยงข้าวคุณ",
        lines: [
          `${PRESS} ${OPENS}`,
          `จ่ายคนเดียวครบแล้ว เลยได้บัตรเพื่อน 1 ใบ ส่งให้เพื่อน 1 คน เพื่อนจ่ายแค่ ฿${ELEMENTAL.buddyPriceBaht} แทน ฿${ELEMENTAL.groupPriceBaht} ใช้ได้คนเดียว ใครสมัครก่อนได้ไป`,
        ],
      };
    case "team-full":
      return {
        subject: `เข้า Discord ${OPENS}`,
        lines: [`ระบบเชื่อม Discord ใช้ได้แล้ว ${PRESS} จะได้เข้าเซิร์ฟเวอร์${OPENS}`],
      };
  }
}

/** Thursday 3 Dec: one reminder for all, plus the team invite for teams with a seat left. */
function reminderCopy(variant: NudgeVariant): { subject: string; lines: string[] } {
  const lines = [`ยังไม่ได้เข้า Discord ${PRESS} ปุ่มเดียว จะได้มีที่นั่งตอนเปิดงานพรุ่งนี้ 19:00`];
  if (variant.name === "team-open") lines.push(`ชวนเพื่อนเข้าทีม ${TEAM_PRICE} ได้ถึงพรุ่งนี้ 23:59 น.`);
  return { subject: "พรุ่งนี้ 19:00 เปิดงาน: เข้า Discord หรือยัง", lines };
}

/**
 * The event is running: their team room and the event's rooms stay hidden
 * until Discord is linked. One email for every line. DRAFT copy, Big
 * (5 Dec 2026): the 422 line is the error students hit on shared devices (PR #572).
 */
function roomCopy(): { subject: string; lines: string[] } {
  return {
    subject: "ยังไม่เห็นห้องทีมใน Discord? เชื่อม Discord กับที่นั่งก่อน",
    lines: [
      "งานเปิดแล้ว แต่ Discord ของคุณยังไม่ได้เชื่อมกับที่นั่ง เลยยังไม่เห็นห้องทีมและห้องของงาน",
      `${PRESS} แล้วเลือก Discord บัญชีที่ใช้ในงาน ห้องทีมจะขึ้นภายในไม่กี่นาที`,
      "ถ้าขึ้นว่า Discord นี้เป็นของบัญชีอื่น ให้ออกจากระบบที่ discord.com ก่อน แล้วลองใหม่",
    ],
  };
}

function copyFor(kind: NudgeKind, variant: NudgeVariant, buddySubject: BuddySubject): { subject: string; lines: string[] } {
  if (kind === "room") return roomCopy();
  return kind === "first" ? firstCopy(variant, buddySubject) : reminderCopy(variant);
}

const BUTTON = "เปิดหน้าที่นั่งของฉัน";

const escape = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** The email for one sign-up. base: the site the link goes to (https://passionseed.org). */
export function discordNudgeContent({
  kind,
  variant,
  payToken,
  base,
  buddySubject = "owe",
}: {
  kind: NudgeKind;
  variant: NudgeVariant;
  payToken: string;
  base: string;
  buddySubject?: BuddySubject;
}) {
  const url = new URL(elementalJoinPath(payToken), base).toString();
  const { subject, lines } = copyFor(kind, variant, buddySubject);
  const text = `${lines.join("\n")}\n\n${BUTTON}: ${url}\n\nPassionSeed`;
  const html = `<!doctype html><html lang="th"><body style="margin:0;padding:24px;background:#0b0b0f;color:#f4f4f5;font-family:'Noto Sans Thai',system-ui,sans-serif">
<p style="font-size:16px;line-height:1.6;margin:0 0 20px">${lines.map(escape).join("<br>")}</p>
<p style="margin:0 0 24px"><a href="${escape(url)}" style="display:inline-block;padding:12px 20px;border-radius:10px;background:#f4f4f5;color:#0b0b0f;font-weight:700;text-decoration:none">${BUTTON}</a></p>
<p style="font-size:13px;color:#a1a1aa;margin:0">PassionSeed</p>
</body></html>`;
  return { subject, text, html };
}
