import { elementalJoinPath } from "./discordLink";

/**
 * Nudge paid Elemental sign-ups that haven't connected Discord. Linking was
 * broken from 29 Nov until web PR #464 went live on 30 Nov, and the Island
 * only seats linked students, so everyone paid and unlinked gets one email
 * with their own seat page link. Like the unpaid reminder
 * (unpaid-reminder.ts), the email holds only the link: no name, no school.
 */

export type NudgeRow = {
  pay_token: string;
  status: string;
  user_id: string | null;
  contact_email: string | null;
};

export type Nudge = { to: string; payToken: string };

export type NudgeKind = "first" | "reminder";

/** Paid, not linked, with an address: one email per sign-up (each has its own seat page). */
export function pickDiscordNudges(rows: readonly NudgeRow[]): Nudge[] {
  const seen = new Set<string>();
  const nudges: Nudge[] = [];
  for (const r of rows) {
    if (r.status !== "paid" || r.user_id || !r.contact_email?.includes("@")) continue;
    if (seen.has(r.pay_token)) continue;
    seen.add(r.pay_token);
    nudges.push({ to: r.contact_email.trim(), payToken: r.pay_token });
  }
  return nudges;
}

const COPY: Record<NudgeKind, { subject: string; line: string }> = {
  first: {
    subject: "กด Connect Discord อีกครั้ง ก่อนเปิดงานศุกร์ 4 ธ.ค. 19:00",
    line: "ระบบเชื่อม Discord ใช้ได้แล้ว เปิดหน้าที่นั่งของน้อง แล้วกด Connect Discord อีกครั้ง จะได้เข้าเซิร์ฟเวอร์ก่อนเปิดงานศุกร์ 4 ธ.ค. 19:00",
  },
  reminder: {
    subject: "พรุ่งนี้ 19:00 เปิดงาน: กด Connect Discord หรือยัง",
    line: "ยังไม่ได้เชื่อม Discord เปิดหน้าที่นั่งของน้อง แล้วกด Connect Discord ปุ่มเดียว จะได้มีที่นั่งตอนเปิดงานพรุ่งนี้ 19:00",
  },
};

const BUTTON = "เปิดหน้าที่นั่งของฉัน";

/** The email for one sign-up. base: the site the link goes to (https://passionseed.org). */
export function discordNudgeContent({ kind, payToken, base }: { kind: NudgeKind; payToken: string; base: string }) {
  const url = new URL(elementalJoinPath(payToken), base).toString();
  const { subject, line } = COPY[kind];
  const text = `${line}\n\n${BUTTON}: ${url}\n\nPassionSeed`;
  const html = `<!doctype html><html lang="th"><body style="margin:0;padding:24px;background:#0b0b0f;color:#f4f4f5;font-family:'Noto Sans Thai',system-ui,sans-serif">
<p style="font-size:16px;line-height:1.6;margin:0 0 20px">${line}</p>
<p style="margin:0 0 24px"><a href="${url}" style="display:inline-block;padding:12px 20px;border-radius:10px;background:#f4f4f5;color:#0b0b0f;font-weight:700;text-decoration:none">${BUTTON}</a></p>
<p style="font-size:13px;color:#a1a1aa;margin:0">PassionSeed</p>
</body></html>`;
  return { subject, text, html };
}
