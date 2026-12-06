/**
 * Ask paid Elemental students whose parent address was never given to type
 * it on the home, so the parent gets the consent link (Big, 2026-12-06):
 * their team can't hand in until that parent agrees
 * (lib/hackathon/elemental/parent-address-nudge.ts).
 *
 *   pnpm elemental:parent-address-nudge [--html <file>]
 *     A dry run (the default): prints only counts, then one sample per line
 *     (with and without an account) built from a made-up token. Sends and
 *     writes nothing.
 *
 *   pnpm elemental:parent-address-nudge --send
 *     Sends. Only with Big's go. Prints counts only, never an address.
 *
 * Each run reads the database fresh, so a later run reaches only students
 * who still haven't given the address. .env.local points at production.
 */
import { writeFileSync } from "fs";
import { Resend } from "resend";

import { ELEMENTAL } from "../components/hackathon/poster/elemental/facts";
import {
  parentAddressNudgeContent,
  pickParentAddressNudges,
  type ParentAddressRow,
} from "../lib/hackathon/elemental/parent-address-nudge";
import { createAdminClient } from "../utils/supabase/admin";

const SITE = "https://passionseed.org";
/** Made up, for the samples only: no sign-up has this token. */
const DEMO_TOKEN = "0123456789abcdef0123456789abcdef";

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i === -1 ? undefined : process.argv[i + 1];
}

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

async function readSignUps(): Promise<ParentAddressRow[]> {
  const { data, error } = await createAdminClient()
    .from("hackathon_event_registrations")
    .select(
      "pay_token, status, contact_email, user_id, members:hackathon_event_registration_members(age, parent_email, parent_consented_at, parent_declined_at, parent_withdrawn_at, parent_offline_consent_at)",
    )
    .eq("event_slug", ELEMENTAL.slug)
    .eq("status", "paid")
    .range(0, 4999);
  if (error) fail(`Could not read sign-ups: ${error.message}`);
  return (data ?? []) as unknown as ParentAddressRow[];
}

async function main() {
  const send = process.argv.includes("--send");
  const rows = await readSignUps();
  const nudges = pickParentAddressNudges(rows);
  const withAccount = nudges.filter((n) => n.hasAccount).length;

  console.log(`${ELEMENTAL.edition} parent address nudge${send ? "" : " (dry run: nothing is sent)"}`);
  console.log(`Paid sign-ups read: ${rows.length}`);
  console.log(`Students to email (a member under 20 with no parent address): ${nudges.length} (${withAccount} with an account)`);

  if (!send) {
    for (const hasAccount of [false, true]) {
      const sample = parentAddressNudgeContent({ payToken: DEMO_TOKEN, base: SITE, hasAccount });
      console.log(`\n--- Sample, ${hasAccount ? "with" : "no"} account ---\nSubject: ${sample.subject}\n\n${sample.text}`);
      const htmlPath = arg("html");
      if (htmlPath) writeFileSync(htmlPath.replace(/(\.html)?$/, `-${hasAccount ? "account" : "no-account"}.html`), sample.html);
    }
    console.log("\nTo send (needs Big's go): pnpm elemental:parent-address-nudge --send");
    return;
  }

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) fail("RESEND_API_KEY is not set.");
  const from = process.env.RESEND_FROM_EMAIL || "hi@noreply.passionseed.org";
  const resend = new Resend(apiKey);
  const day = new Date().toISOString().slice(0, 10);
  let sent = 0;
  let failed = 0;
  for (const n of nudges) {
    const { subject, html, text } = parentAddressNudgeContent({ payToken: n.payToken, base: SITE, hasAccount: n.hasAccount });
    try {
      const { error } = await resend.emails.send(
        { from: `PassionSeed <${from}>`, to: [n.to], subject, html, text },
        { idempotencyKey: `elemental-parent-address-${n.payToken.slice(0, 16)}-${day}` },
      );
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
