/**
 * Ask paid Elemental sign-ups that haven't connected Discord to press
 * "เข้า Discord ด้วยบัญชีของเรา" on their seat page, and where the page can
 * bring a teammate, to bring one (lib/hackathon/elemental/discord-nudge.ts).
 *
 *   pnpm elemental:discord-nudge [--kind first|reminder] [--buddy-subject owe|pass] [--html <file>]
 *     A dry run (the default). Reads the sign-ups and prints only totals:
 *     paid, linked, and how many would get each line, then one sample per
 *     line built from a made-up token (--html also writes each sample as a
 *     page, <file> with the line's name added). Sends nothing and writes
 *     nothing to the database.
 *
 *   pnpm elemental:discord-nudge --send [--kind first|reminder|room] [--buddy-subject owe|pass] [--via brevo]
 *     Sends. Only with Big's go. Prints counts only, never an address.
 *     --via brevo sends through Brevo first (BREVO_API_KEY, from
 *     events@passionseed.org), Resend only if Brevo refuses one: Resend's
 *     free plan stops at 100 a day.
 *
 * --sent-log <file> (default scripts/elemental/local/discord-nudge-<kind>-sent.txt,
 * git-ignored): each email sent adds a hash of its seat token, and a later
 * run skips those, so a run cut short by a provider's daily cap finishes the
 * next day without a second email to anyone. A run stops after 5 failures in
 * a row (every provider out of quota).
 *
 * --kind room (5 Dec on, the event is running): every paid sign-up with no
 * linked Discord, account or not, gets one email: their team room stays
 * hidden until they connect. The lines below don't change its copy.
 *
 * Who: elemental-2026 sign-ups that are paid and have no linked account
 * (user_id is null). Each gets one line:
 *   team-open       in a team with a seat left: also bring 2 friends (1 when one seat is left)
 *   solo-with-pass  paid ฿199 alone with an unused buddy pass: also send the pass
 *   team-full       everyone else: Discord only
 * --buddy-subject picks solo-with-pass's subject on the first email: owe
 * (default, "เพื่อนคุณต้องเลี้ยงข้าวคุณ") or pass ("บัตรเพื่อน ฿99 [เหลือ 1/1]").
 * The reminder has one subject for all.
 *
 * Each run reads the database fresh, so the Thursday reminder
 * (--kind reminder) reaches only those still unlinked by then, with the
 * seats and passes as they are then.
 *
 * .env.local points at the production database, so the dry run reads real
 * rows. It only reads, and prints totals only.
 */
import { createHash } from "crypto";
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "fs";
import { dirname } from "path";
import { Resend } from "resend";

import { sendTransactional } from "../lib/email/brevo-fallback";

import { ELEMENTAL } from "../components/hackathon/poster/elemental/facts";
import {
  discordNudgeContent,
  NUDGE_VARIANTS,
  nudgeContext,
  pickDiscordNudges,
  type BuddySubject,
  type NudgeKind,
  type NudgeRow,
  type NudgeSignUp,
  type NudgeVariant,
  type NudgeVariantName,
} from "../lib/hackathon/elemental/discord-nudge";
import { createAdminClient } from "../utils/supabase/admin";

const SITE = "https://passionseed.org";
/** Made up, for the samples only: no sign-up has this token. */
const DEMO_TOKEN = "0123456789abcdef0123456789abcdef";
/** One sample per line. team-open shows the usual ask of 2. */
const SAMPLE_VARIANTS: Record<NudgeVariantName, NudgeVariant> = {
  "team-open": { name: "team-open", ask: 2 },
  "solo-with-pass": { name: "solo-with-pass" },
  "team-full": { name: "team-full" },
};

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i === -1 ? undefined : process.argv[i + 1];
}

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

/** The paid sign-ups, with the columns that pick the line. Read-only. */
async function readPaid(): Promise<NudgeRow[]> {
  const { data, error } = await createAdminClient()
    .from("hackathon_event_registrations")
    .select(
      "id, pay_token, status, user_id, discord_user_id, contact_email, amount_baht, member_count, team_id, buddy_pass_code, buddy_pass_from_registration_id",
    )
    .eq("event_slug", ELEMENTAL.slug)
    .eq("status", "paid")
    .range(0, 4999);
  if (error) fail(`Could not read sign-ups: ${error.message}`);
  return (data ?? []) as NudgeRow[];
}

/** Every sign-up of the event, for seats left per team and used passes. No contact columns. Read-only. */
async function readSignUps(): Promise<NudgeSignUp[]> {
  const { data, error } = await createAdminClient()
    .from("hackathon_event_registrations")
    .select("id, status, member_count, created_at, team_joined_at, team_id, buddy_pass_from_registration_id")
    .eq("event_slug", ELEMENTAL.slug)
    .range(0, 4999);
  if (error) fail(`Could not read sign-ups: ${error.message}`);
  return (data ?? []) as NudgeSignUp[];
}

async function main() {
  const send = process.argv.includes("--send");
  const kindArg = arg("kind") ?? "first";
  if (kindArg !== "first" && kindArg !== "reminder" && kindArg !== "room") fail("--kind takes first, reminder or room.");
  const kind: NudgeKind = kindArg;
  const via = arg("via") ?? "resend";
  if (via !== "resend" && via !== "brevo") fail("--via takes resend or brevo.");
  const subjectArg = arg("buddy-subject") ?? "owe";
  if (subjectArg !== "owe" && subjectArg !== "pass") fail("--buddy-subject takes owe or pass.");
  const buddySubject: BuddySubject = subjectArg;

  const [rows, signUps] = await Promise.all([readPaid(), readSignUps()]);
  const ctx = nudgeContext(signUps);
  const sentLog = arg("sent-log") ?? `scripts/elemental/local/discord-nudge-${kind}-sent.txt`;
  const tokenHash = (token: string) => createHash("sha256").update(token).digest("hex").slice(0, 24);
  const alreadySent = new Set(existsSync(sentLog) ? readFileSync(sentLog, "utf8").split("\n").filter(Boolean) : []);
  const picked = pickDiscordNudges(rows, ctx, kind);
  const nudges = picked.filter((n) => !alreadySent.has(tokenHash(n.payToken)));
  const linked = rows.filter((r) => (kind === "room" ? r.discord_user_id : r.user_id)).length;
  const count = (name: NudgeVariantName) => nudges.filter((n) => n.variant.name === name).length;
  const askOne = nudges.filter((n) => n.variant.name === "team-open" && n.variant.ask === 1).length;
  const teamless = new Set(rows.filter((r) => !r.team_id).map((r) => r.pay_token));
  const noTeam = nudges.filter((n) => n.variant.name === "team-full" && teamless.has(n.payToken)).length;

  console.log(`${ELEMENTAL.edition} Discord nudge (${kind})${send ? "" : " (dry run: nothing is sent)"}`);
  console.log([`Paid ${rows.length}`, `Linked ${linked}`, ...NUDGE_VARIANTS.map((v) => `${v} ${count(v)}`)].join(" · "));
  if (picked.length !== nudges.length) console.log(`Already sent (in ${sentLog}): ${picked.length - nudges.length}`);
  console.log(`Emails: ${nudges.length}. team-open asks for 1 friend in ${askOne}, 2 in ${count("team-open") - askOne}. team-full with no team: ${noTeam}.`);

  if (!send) {
    const htmlPath = arg("html");
    const shown = new Map<string, string>();
    for (const name of NUDGE_VARIANTS) {
      const sample = discordNudgeContent({ kind, variant: SAMPLE_VARIANTS[name], payToken: DEMO_TOKEN, base: SITE, buddySubject });
      const body = `Subject: ${sample.subject}\n\n${sample.text}`;
      const same = shown.get(body);
      console.log(`\n--- Sample: ${name}, made-up token ---`);
      console.log(same ? `(same as ${same})` : body);
      if (!same) shown.set(body, name);
      if (htmlPath) writeFileSync(`${htmlPath.replace(/\.html?$/, "")}-${name}.html`, sample.html);
    }
    if (htmlPath) console.log(`\nSample pages written next to ${htmlPath}`);
    console.log(
      `\nTo send (needs Big's go): pnpm elemental:discord-nudge --send --kind ${kind}${kind === "first" ? ` --buddy-subject ${buddySubject}` : ""}${via === "brevo" ? " --via brevo" : ""}`,
    );
    return;
  }

  if (via === "brevo") {
    if (!process.env.BREVO_API_KEY) fail("BREVO_API_KEY is not set.");
    // sendTransactional reads this: Brevo first, then Resend.
    process.env.EMAIL_PRIMARY = "brevo";
  }
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) fail("RESEND_API_KEY is not set.");
  const from = process.env.RESEND_FROM_EMAIL || "hi@noreply.passionseed.org";
  const resend = new Resend(apiKey);
  mkdirSync(dirname(sentLog), { recursive: true });
  let sent = 0;
  let failed = 0;
  let failedInARow = 0;
  for (const n of nudges) {
    if (failedInARow >= 5) {
      console.log(`Stopped after 5 failures in a row: ${nudges.length - sent - failed} left for a later run.`);
      break;
    }
    const { subject, html, text } = discordNudgeContent({ kind, variant: n.variant, payToken: n.payToken, base: SITE, buddySubject });
    try {
      const message = { from: `PassionSeed <${from}>`, to: [n.to], subject, html, text };
      const { error } = await sendTransactional(message, () => resend.emails.send(message));
      if (error) {
        failed++;
        failedInARow++;
      } else {
        sent++;
        failedInARow = 0;
        appendFileSync(sentLog, `${tokenHash(n.payToken)}\n`);
      }
    } catch {
      failed++;
      failedInARow++;
    }
    await new Promise((done) => setTimeout(done, 600));
  }
  console.log(`Sent ${sent}, failed ${failed}.`);
}

main().catch((error) => fail(error instanceof Error ? error.message : String(error)));
