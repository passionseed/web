/**
 * Ask paid Elemental sign-ups that haven't connected Discord to press
 * Connect Discord on their seat page (lib/hackathon/elemental/discord-nudge.ts).
 *
 *   pnpm elemental:discord-nudge [--kind first|reminder] [--html <file>]
 *     A dry run (the default). Reads the sign-ups and prints only how many
 *     are paid, linked and would get the email, then one sample built from
 *     a made-up token (--html also writes the sample as a page). Sends
 *     nothing and writes nothing.
 *
 *   pnpm elemental:discord-nudge --send [--kind first|reminder]
 *     Sends. Only with Big's go. Prints counts only, never an address.
 *
 * Who: elemental-2026 sign-ups that are paid and have no linked account
 * (user_id is null). Each run reads the database fresh, so the Thursday
 * reminder (--kind reminder) reaches only those still unlinked by then.
 *
 * .env.local points at the production database, so the dry run reads real
 * rows. It prints totals only.
 */
import { writeFileSync } from "fs";
import { Resend } from "resend";

import { ELEMENTAL } from "../components/hackathon/poster/elemental/facts";
import { discordNudgeContent, pickDiscordNudges, type NudgeKind, type NudgeRow } from "../lib/hackathon/elemental/discord-nudge";
import { createAdminClient } from "../utils/supabase/admin";

const SITE = "https://passionseed.org";
/** Made up, for the sample only: no sign-up has this token. */
const DEMO_TOKEN = "0123456789abcdef0123456789abcdef";

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i === -1 ? undefined : process.argv[i + 1];
}

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

async function readPaid(): Promise<NudgeRow[]> {
  const db = createAdminClient();
  const { data, error } = await db
    .from("hackathon_event_registrations")
    .select("pay_token, status, user_id, contact_email")
    .eq("event_slug", ELEMENTAL.slug)
    .eq("status", "paid")
    .range(0, 4999);
  if (error) fail(`Could not read sign-ups: ${error.message}`);
  return (data ?? []) as NudgeRow[];
}

async function main() {
  const send = process.argv.includes("--send");
  const kindArg = arg("kind") ?? "first";
  if (kindArg !== "first" && kindArg !== "reminder") fail("--kind takes first or reminder.");
  const kind: NudgeKind = kindArg;

  const rows = await readPaid();
  const nudges = pickDiscordNudges(rows);
  const linked = rows.filter((r) => r.user_id).length;

  console.log(`${ELEMENTAL.edition} Discord nudge (${kind})${send ? "" : " (dry run: nothing is sent)"}`);
  console.log(`Paid: ${rows.length}  Linked: ${linked}  Emails to send: ${nudges.length}`);

  if (!send) {
    const sample = discordNudgeContent({ kind, payToken: DEMO_TOKEN, base: SITE });
    console.log("\n--- Sample, made-up token ---");
    console.log(`Subject: ${sample.subject}\n`);
    console.log(sample.text);
    const htmlPath = arg("html");
    if (htmlPath) {
      writeFileSync(htmlPath, sample.html);
      console.log(`\nSample page written to ${htmlPath}`);
    }
    console.log(`\nTo send (needs Big's go): pnpm elemental:discord-nudge --send --kind ${kind}`);
    return;
  }

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) fail("RESEND_API_KEY is not set.");
  const from = process.env.RESEND_FROM_EMAIL || "hi@noreply.passionseed.org";
  const resend = new Resend(apiKey);
  let sent = 0;
  let failed = 0;
  for (const n of nudges) {
    const { subject, html, text } = discordNudgeContent({ kind, payToken: n.payToken, base: SITE });
    try {
      const { error } = await resend.emails.send({ from: `PassionSeed <${from}>`, to: [n.to], subject, html, text });
      if (error) failed++;
      else sent++;
    } catch {
      failed++;
    }
    // Resend allows a few requests a second.
    await new Promise((done) => setTimeout(done, 600));
  }
  console.log(`Sent ${sent}, failed ${failed}.`);
}

main().catch((error) => fail(error instanceof Error ? error.message : String(error)));
