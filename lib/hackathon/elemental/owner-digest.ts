import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { formatThaiDate } from "@/lib/content/shift-cohort";
import { addBangkokDays, atBangkok, bangkokDay } from "@/lib/elemental/core";

import {
  FEED_PRIVACY_LINE,
  NOTE_CHANGED,
  NOTE_TRIED,
  bookingLine,
  elementTh,
  feedTimeLabel,
  handinDueLabel,
  ownerDigestHeadline,
  teamStatusLine,
  unmatchedBookingsLine,
  type OwnerFeed,
} from "./owner-feed";

/**
 * The owner digest (Squad 3, 2026-11-30): every two days during the event,
 * each problem owner gets their "Your teams" feed by email, so no owner goes
 * more than two days without news of the teams on their problem.
 *
 * Days: Sun 6, Tue 8, Thu 10 and Sat 12 Dec, at 09:00 Bangkok.
 * scripts/elemental-owner-digest.ts makes them. By default it only writes
 * drafts; it sends only with ELEMENTAL_OWNER_DIGEST_SEND=on AND --send.
 * Pure: content and dates, shared by the script, the admin preview and tests.
 */

export const DIGEST_DAYS = ["2026-12-06", "2026-12-08", "2026-12-10", "2026-12-12"] as const;
export type DigestDay = (typeof DIGEST_DAYS)[number];
export const DIGEST_TIME = "09:00";

/** The most days an owner should wait between updates. */
export const DIGEST_MAX_GAP_DAYS = 2;

export function isDigestDay(value: unknown): value is DigestDay {
  return typeof value === "string" && (DIGEST_DAYS as readonly string[]).includes(value);
}

/** When a digest day's emails may go: 09:00 Bangkok that day. */
export function digestSendAt(day: DigestDay): Date {
  return atBangkok(day, DIGEST_TIME);
}

/** The next digest day on or after the given Bangkok day, or null after the last. */
export function nextDigestDay(today: string): DigestDay | null {
  return DIGEST_DAYS.find((d) => d >= today) ?? null;
}

/** Whole Bangkok days from one day to another ("2026-12-06" to "2026-12-08" is 2). */
export function bangkokDaysBetween(from: string, to: string): number {
  const ms = (d: string) => Date.UTC(Number(d.slice(0, 4)), Number(d.slice(5, 7)) - 1, Number(d.slice(8, 10)));
  return Math.round((ms(to) - ms(from)) / 86_400_000);
}

export type DigestStatus = {
  lastDay: string | null;
  /** Days since the last digest, or since the first digest was due when none went. */
  daysSince: number | null;
  nextDay: DigestDay | null;
  /** True once the digests have started and this owner is past the two-day gap. */
  overdue: boolean;
};

/**
 * Where one owner stands against "an update at least every two days".
 * The clock starts at the first digest (6 Dec 09:00); before that nobody is overdue.
 */
export function digestStatus(sentDays: readonly string[], now: Date): DigestStatus {
  const today = bangkokDay(now);
  const lastDay = [...sentDays].sort().pop() ?? null;
  const started = now.getTime() >= digestSendAt(DIGEST_DAYS[0]).getTime();
  const nextDay = nextDigestDay(lastDay && lastDay >= today ? addBangkokDays(today, 1) : today);
  if (!started) return { lastDay, daysSince: lastDay ? bangkokDaysBetween(lastDay, today) : null, nextDay, overdue: false };
  const from = lastDay ?? DIGEST_DAYS[0];
  const daysSince = bangkokDaysBetween(from, today);
  // After Demo Day the event is over: nobody is chased for a 14 Dec update.
  const over = today > DIGEST_DAYS[DIGEST_DAYS.length - 1];
  const overdue = !over && (lastDay === null || daysSince > DIGEST_MAX_GAP_DAYS);
  return { lastDay, daysSince, nextDay, overdue };
}

// ---------------------------------------------------------------------------
// The email
// ---------------------------------------------------------------------------

/** Escapes text for HTML: every student-typed string in the email goes through it. */
export function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}
const escape = escapeHtml;

export type DigestContent = { subject: string; text: string; html: string };

/**
 * One owner's digest. Every student-typed text in it already passed the
 * feed's privacy rule (owner-feed.ts); here it is only escaped.
 */
export function ownerDigestContent(input: { orgName: string; feed: OwnerFeed; day: DigestDay; ownerUrl: string }): DigestContent {
  const { orgName, feed, day, ownerUrl } = input;
  const th = elementTh(feed.element);
  const date = formatThaiDate(day);
  const subject = `อัปเดตทีมธาตุ${th} ${date} | ${ELEMENTAL.edition} Hackathon`;
  const hello = `สวัสดี ${orgName}`;
  const lead = `นี่คือความคืบหน้าของทีมที่ทำโจทย์ธาตุ${th}ของคุณ`;
  const headline = ownerDigestHeadline(feed);
  const due = handinDueLabel();
  const live = "ดูข้อมูลล่าสุดได้ตลอดเวลาที่หน้าเจ้าของโจทย์ (เข้าด้วยอีเมลนี้)";
  const footer = [
    `เราส่งอัปเดตนี้ทุก 2 วันระหว่างงาน (${DIGEST_DAYS.map((d) => formatThaiDate(d, false)).join(", ")})`,
    FEED_PRIVACY_LINE,
    "นักเรียนส่วนใหญ่ยังไม่บรรลุนิติภาวะ ขอความกรุณาไม่ส่งต่ออีเมลนี้",
  ];
  const unmatched = unmatchedBookingsLine(feed.unmatchedBookings);

  // Plain text.
  const textTeams = feed.teams.map((t) => {
    const lines = [`• ${t.label}`, `  ${teamStatusLine(t)}`];
    for (const n of t.notes) {
      if (n.tried) lines.push(`  ${NOTE_TRIED}: ${n.tried}`);
      if (n.changed) lines.push(`  ${NOTE_CHANGED}: ${n.changed}`);
      lines.push(`  (${feedTimeLabel(n.at)})`);
    }
    if (t.bookings.length > 0) lines.push(`  นัดคุยกับคุณ: ${t.bookings.map(bookingLine).join(", ")}`);
    return lines.join("\n");
  });
  const text = [hello, lead, headline, due, ...textTeams, unmatched, `${live}\n${ownerUrl}`, ...footer].filter(Boolean).join("\n\n");

  // HTML: inline styles only, a light page most mail apps keep as is.
  const p = (body: string, style = "") => `<p style="margin:0 0 12px;font-size:16px;line-height:1.55;${style}">${body}</p>`;
  const muted = "color:#5c564e;";
  const htmlTeams = feed.teams
    .map((t) => {
      const notes = t.notes
        .map(
          (n) =>
            `<div style="margin:8px 0 0;padding-left:10px;border-left:2px solid #c35a22;font-size:15px;line-height:1.55;">` +
            (n.tried ? `<div><span style="${muted}">${NOTE_TRIED}:</span> ${escape(n.tried)}</div>` : "") +
            (n.changed ? `<div><span style="${muted}">${NOTE_CHANGED}:</span> ${escape(n.changed)}</div>` : "") +
            `<div style="font-size:13px;${muted}">${escape(feedTimeLabel(n.at))}</div></div>`
        )
        .join("");
      const bookings =
        t.bookings.length > 0
          ? `<div style="margin-top:8px;font-size:15px;"><span style="${muted}">นัดคุยกับคุณ:</span> ${escape(t.bookings.map(bookingLine).join(", "))}</div>`
          : "";
      return (
        `<div style="padding:14px 0;border-top:1px solid #ddd6cb;">` +
        `<div style="font-size:18px;font-weight:600;${t.named ? "" : "font-style:italic;"}">${escape(t.label)}</div>` +
        `<div style="font-size:15px;${muted}">${escape(teamStatusLine(t))}</div>${notes}${bookings}</div>`
      );
    })
    .join("");
  const html =
    `<div style="max-width:600px;margin:0 auto;padding:24px 20px;background:#fbf8f2;color:#1e1c1a;font-family:Helvetica,Arial,sans-serif;">` +
    p(escape(hello)) +
    p(escape(lead)) +
    p(escape(headline), "font-size:20px;font-weight:600;") +
    p(escape(due), muted) +
    (htmlTeams ? `<div style="margin:8px 0 16px;border-bottom:1px solid #ddd6cb;">${htmlTeams}</div>` : "") +
    (unmatched ? p(escape(unmatched), muted) : "") +
    p(`${escape(live)}<br><a href="${escape(ownerUrl)}" style="color:#b8301a;">${escape(ownerUrl)}</a>`) +
    footer.map((f) => p(escape(f), `font-size:13px;${muted}`)).join("") +
    `</div>`;

  return { subject, text, html };
}
