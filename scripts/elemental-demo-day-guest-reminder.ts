/**
 * Email every Demo Day guest who gave an email a reminder the day before, with the
 * time, room, map and calendar links (Big, 2026-12-09). The content is fixed: nothing
 * a guest typed goes into it (lib/hackathon/elemental/demo-day-guest-email.ts).
 *
 *   pnpm elemental:demo-day-guest-reminder [--html <file>]
 *     A dry run (the default): prints how many guests would get it, and the sample
 *     subject (--html writes the email as a page). Sends nothing.
 *
 *   pnpm elemental:demo-day-guest-reminder --send
 *     Sends, on Fri 11 Dec. Prints counts only, never an address or name.
 *
 * Running it twice on the same day sends once: each send carries a Resend idempotency
 * key of the row and the date. .env.local points at the production database.
 */
import { writeFileSync } from "fs";

import { ELEMENTAL } from "../components/hackathon/poster/elemental/facts";
import { guestEmailContent, sendGuestEmail } from "../lib/hackathon/elemental/demo-day-guest-email";
import { createAdminClient } from "../utils/supabase/admin";

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i === -1 ? undefined : process.argv[i + 1];
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const send = process.argv.includes("--send");
  const { data, error } = await createAdminClient()
    .from("elemental_demo_day_guests")
    .select("id, email")
    .eq("event_slug", ELEMENTAL.slug)
    .not("email", "is", null)
    .range(0, 1999);
  if (error) {
    console.error(`Could not read guests: ${error.message}`);
    process.exit(1);
  }
  const guests = (data ?? []).filter((g): g is { id: string; email: string } => Boolean(g.email?.trim()));

  console.log(`${ELEMENTAL.edition} Demo Day guest reminder${send ? "" : " (dry run: nothing is sent)"}`);
  console.log(`Guests with an email: ${guests.length}`);

  if (!send) {
    const sample = guestEmailContent("reminder");
    console.log(`Subject: ${sample.subject}`);
    const htmlPath = arg("html");
    if (htmlPath) {
      writeFileSync(htmlPath, sample.html);
      console.log(`Sample written to ${htmlPath}`);
    }
    console.log("\nTo send: pnpm elemental:demo-day-guest-reminder --send");
    return;
  }

  const day = new Date().toISOString().slice(0, 10);
  const counts = { sent: 0, skipped: 0, failed: 0 };
  for (const g of guests) {
    counts[await sendGuestEmail(g.email.trim(), "reminder", `elemental-demo-day-reminder-${g.id}-${day}`)]++;
    // Resend allows a few requests a second.
    await sleep(600);
  }
  console.log(`Sent ${counts.sent}, skipped ${counts.skipped} (no RESEND_API_KEY), failed ${counts.failed}.`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
