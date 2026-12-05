/**
 * The Elemental owner digest: each problem owner's "Your teams" feed as an
 * email, on Sun 6, Tue 8, Thu 10 and Sat 12 Dec at 09:00 Bangkok
 * (lib/hackathon/elemental/owner-digest.ts).
 *
 *   pnpm elemental:owner-digest [--date 2026-12-06] [--org <slug>]
 *     Drafts (the default). Reads the owners and their teams and writes one
 *     HTML file per owner, plus index.html, under
 *     drafts/elemental-owner-digests/<date>/ (gitignored: the drafts hold
 *     student progress text, so never commit or share them). Sends nothing
 *     and writes nothing to the bucket. Prints counts only.
 *
 *   pnpm elemental:owner-digest --demo [--date 2026-12-08]
 *     Made-up teams, no database: drafts/elemental-owner-digests/demo/<date>.html.
 *
 *   ELEMENTAL_OWNER_DIGEST_SEND=on pnpm elemental:owner-digest --send --date 2026-12-06
 *     Sends. Only with Big's go. Needs BOTH the env flag and --send, refuses
 *     before 09:00 Bangkok on that day, skips an owner who already got that
 *     day's digest, and records each sent one in the bucket
 *     (elemental-owners/<org>/_digest/<date>.json, counts only), which the
 *     admin page /admin/hackathon/owners/digests reads.
 *
 * Who gets one: every owner with an element and a confirmation email, except
 * mentor-only sign-ups. The date defaults to today in Bangkok and must be one
 * of the four digest days.
 *
 * Reads .env.production (the production bucket and database, like
 * elemental:owner-kit).
 */
import { mkdirSync, writeFileSync } from "fs";
import { join } from "path";

import { bangkokDay } from "../lib/elemental/core";
import { DIGEST_DAYS, digestSendAt, escapeHtml as escape, isDigestDay, ownerDigestContent, type DigestDay } from "../lib/hackathon/elemental/owner-digest";
import { saveDigestRecord } from "../lib/hackathon/elemental/owner-digest-store";
import { DEMO_ORG_NAME, demoOwnerFeed } from "../lib/hackathon/elemental/owner-feed-demo";
import { loadOwnerAdminRows, type OwnerAdminRow } from "../lib/hackathon/elemental/owner-admin";
import { parseOwnerElement } from "../lib/hackathon/elemental/owner-link";
import { sendOwnerEmail } from "../lib/hackathon/elemental/owner-login-email";
import { loadOwnerFeed } from "../lib/supabase/elemental-owner-feed";

const SITE = process.env.ELEMENTAL_OWNER_DIGEST_SITE || "https://www.passionseed.org";
const OWNER_URL = `${SITE}/hackathon/elemental/owner#teams`;
const OUT = join(process.cwd(), "drafts", "elemental-owner-digests");

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i === -1 ? undefined : process.argv[i + 1];
}

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}


/** A draft page: the subject on top, then the email as it would arrive. */
function draftPage(subject: string, html: string, note: string): string {
  return `<!doctype html><html lang="th"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape(subject)}</title>
<body style="margin:0;background:#e9e4da;font-family:Helvetica,Arial,sans-serif;">
<div style="max-width:600px;margin:0 auto;padding:16px 20px 0;font-size:13px;color:#5c564e;">DRAFT, not sent. ${escape(note)}<br><b>Subject:</b> ${escape(subject)}</div>
${html}</body></html>`;
}

function recipients(rows: OwnerAdminRow[], onlyOrg: string | undefined) {
  return rows
    .filter((r) => !onlyOrg || r.org === onlyOrg)
    .map((r) => ({ row: r, element: parseOwnerElement(r.element) }))
    .filter((r): r is { row: OwnerAdminRow; element: NonNullable<ReturnType<typeof parseOwnerElement>> } =>
      Boolean(r.element && r.row.email && !r.row.mentorOnly)
    );
}

async function main() {
  const send = process.argv.includes("--send");
  const demo = process.argv.includes("--demo");
  const now = new Date();
  const day = arg("date") ?? bangkokDay(now);
  if (!isDigestDay(day)) fail(`--date must be one of the digest days: ${DIGEST_DAYS.join(", ")} (got ${day}).`);
  const onlyOrg = arg("org");

  if (demo) {
    if (send) fail("--demo never sends.");
    const { subject, html } = ownerDigestContent({ orgName: DEMO_ORG_NAME, feed: demoOwnerFeed(), day, ownerUrl: OWNER_URL });
    mkdirSync(join(OUT, "demo"), { recursive: true });
    const file = join(OUT, "demo", `${day}.html`);
    writeFileSync(file, draftPage(subject, html, "Made-up teams."));
    console.log(`Demo digest written: ${file}`);
    return;
  }

  if (send) {
    if (process.env.ELEMENTAL_OWNER_DIGEST_SEND !== "on") fail("Not sending: set ELEMENTAL_OWNER_DIGEST_SEND=on as well as --send (Big's go first).");
    if (!process.env.RESEND_API_KEY) fail("Not sending: RESEND_API_KEY is missing.");
    if (now < digestSendAt(day as DigestDay)) fail(`Not sending: the ${day} digest goes at 09:00 Bangkok that day, not before.`);
  }

  const rows = await loadOwnerAdminRows();
  const list = recipients(rows, onlyOrg);
  console.log(`${day} owner digest${send ? "" : " (drafts: nothing is sent)"}`);
  console.log(`Owners with an element and an email: ${list.length}${onlyOrg ? ` (only ${onlyOrg})` : ""}`);

  const dir = join(OUT, day);
  if (!send) mkdirSync(dir, { recursive: true });
  const index: string[] = [];
  let made = 0;
  let sent = 0;
  let skipped = 0;
  let failed = 0;

  for (const { row, element } of list) {
    if (send && row.digestDays.includes(day)) {
      skipped += 1;
      continue;
    }
    const feed = await loadOwnerFeed(element, row.mentorId, now);
    if (!feed) {
      failed += 1;
      console.error(`  ${row.org}: couldn't read the teams; no digest`);
      continue;
    }
    const content = ownerDigestContent({ orgName: row.name, feed, day: day as DigestDay, ownerUrl: OWNER_URL });
    if (!send) {
      writeFileSync(join(dir, `${row.org}.html`), draftPage(content.subject, content.html, `For ${row.org} (${element}).`));
      index.push(`<li><a href="${escape(row.org)}.html">${escape(row.org)}</a> (${element}): ${feed.total} teams, ${feed.active} active in 2 days</li>`);
      made += 1;
      continue;
    }
    const ok = await sendOwnerEmail(row.email!, content);
    if (!ok) {
      failed += 1;
      console.error(`  ${row.org}: not sent (see the log line above)`);
      continue;
    }
    await saveDigestRecord(row.org, { day, sentAt: new Date().toISOString(), teams: feed.total, active: feed.active });
    sent += 1;
  }

  if (!send) {
    writeFileSync(join(dir, "index.html"), `<!doctype html><meta charset="utf-8"><title>Owner digests ${day}</title><h1>Owner digests ${day} (drafts)</h1><ul>${index.join("")}</ul>`);
    console.log(`Drafts written: ${made}, in ${dir}`);
  } else {
    console.log(`Sent: ${sent}. Already sent today, skipped: ${skipped}.`);
  }
  if (failed > 0) console.log(`Failed: ${failed}`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
