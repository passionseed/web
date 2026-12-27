/**
 * Email every Elemental parent who hasn't answered a fresh consent link, to
 * the parent's address only (Big, 2026-12-06). The link is the permalink
 * (lib/hackathon/elemental/parent-link.ts), so it is the same link the
 * student's "send again" gives, and it never expires or gets replaced.
 *
 *   pnpm elemental:parent-reminder [--html <file>]
 *     A dry run (the default): prints only counts, then one sample built from
 *     made-up data (--html writes it as a page). Sends and writes nothing.
 *
 *   pnpm elemental:parent-reminder --send
 *     Sends. Only with Big's go. Prints counts only, never an address or name.
 *
 * Who: paid elemental-2026 sign-ups, members under 20 whose parent address is
 * on file and whose parent never answered (lib/hackathon/elemental/parent-reminder.ts).
 * Members with no parent address are counted, for LINE.
 *
 * Since 2026-12-10 students open or share the link themselves (ParentShareLink.tsx);
 * run this only with Big's go, since every run is one email per waiting parent.
 *
 * Running it twice sends twice, but the link inside stays the same, so an
 * extra email does no harm. .env.local points at the production database.
 */
import { writeFileSync } from "fs";
import { Resend } from "resend";

import { ELEMENTAL } from "../components/hackathon/poster/elemental/facts";
import { parentLinkToken } from "../lib/hackathon/elemental/parent-link";
import { pickParentReminders, type ParentReminderRow } from "../lib/hackathon/elemental/parent-reminder";
import { parentLinkExpiry } from "../lib/hackathon/elemental/research";
import { ELEMENTAL_PARENT_PREFIX, buildElementalParentEmail } from "../lib/hackathon/elemental/research-email";
import { sha256Hex } from "../lib/seedstack/tokens";
import { createAdminClient } from "../utils/supabase/admin";

const SITE = "https://passionseed.org";

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i === -1 ? undefined : process.argv[i + 1];
}

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

async function readMembers(): Promise<ParentReminderRow[]> {
  const { data, error } = await createAdminClient()
    .from("hackathon_event_registration_members")
    .select(
      "id, nickname, full_name, age, parent_email, parent_consented_at, parent_declined_at, parent_withdrawn_at, parent_offline_consent_at, hackathon_event_registrations!inner(event_slug, status)",
    )
    .eq("hackathon_event_registrations.event_slug", ELEMENTAL.slug)
    .range(0, 4999);
  if (error) fail(`Could not read members: ${error.message}`);
  return (data ?? []).map((m) => {
    const { hackathon_event_registrations: reg, ...member } = m as typeof m & {
      hackathon_event_registrations: { status: string } | { status: string }[];
    };
    const one = (Array.isArray(reg) ? reg[0] : reg) as { status: string } | undefined;
    const status = one?.status;
    return { ...(member as Omit<ParentReminderRow, "registration_status">), registration_status: status ?? "" };
  });
}

/**
 * Puts the permalink on the member, only while the parent still hasn't
 * answered (the same guard as the pick, checked again in the update), so a
 * parent who answered a moment ago is never emailed.
 */
async function setLink(memberId: string, parentEmail: string): Promise<string | null> {
  const token = parentLinkToken(memberId, parentEmail);
  const { data, error } = await createAdminClient()
    .from("hackathon_event_registration_members")
    .update({ parent_token_hash: sha256Hex(token), parent_token_expires_at: parentLinkExpiry().toISOString() })
    .eq("id", memberId)
    .eq("parent_email", parentEmail)
    .is("parent_consented_at", null)
    .is("parent_declined_at", null)
    .is("parent_withdrawn_at", null)
    .is("parent_offline_consent_at", null)
    .select("id");
  if (error) throw new Error(error.message);
  return (data?.length ?? 0) > 0 ? token : null;
}

async function main() {
  const send = process.argv.includes("--send");
  const pick = pickParentReminders(await readMembers());

  console.log(`${ELEMENTAL.edition} parent reminder${send ? "" : " (dry run: nothing is sent)"}`);
  console.log(`Parents to email (paid, under 20, never answered): ${pick.send.length}`);
  console.log(`No parent address on file (reach through LINE): ${pick.noAddress}`);
  console.log(`Left alone: ${JSON.stringify(pick.skipped)}`);

  if (!send) {
    const sample = buildElementalParentEmail({ nickname: "มิว", url: `${SITE}${ELEMENTAL_PARENT_PREFIX}demo`, reminder: true });
    console.log(`\n--- Sample, made-up data ---\nSubject: ${sample.subject}`);
    const htmlPath = arg("html");
    if (htmlPath) {
      writeFileSync(htmlPath, sample.html);
      console.log(`Sample page written to ${htmlPath}`);
    }
    console.log("\nTo send (needs Big's go): pnpm elemental:parent-reminder --send");
    return;
  }

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) fail("RESEND_API_KEY is not set.");
  const from = process.env.RESEND_FROM_EMAIL || "hi@noreply.passionseed.org";
  const resend = new Resend(apiKey);
  const day = new Date().toISOString().slice(0, 10);
  let sent = 0;
  let answered = 0;
  let failed = 0;
  for (const member of pick.send) {
    const to = member.parent_email!.trim();
    try {
      const token = await setLink(member.id, member.parent_email!);
      if (!token) {
        answered++;
        continue;
      }
      const email = buildElementalParentEmail({
        nickname: member.nickname || member.full_name,
        url: `${SITE}${ELEMENTAL_PARENT_PREFIX}${token}`,
        reminder: true,
      });
      const { error } = await resend.emails.send(
        { from: `PassionSeed <${from}>`, to: [to], ...email },
        { idempotencyKey: `elemental-parent-reminder-${member.id}-${day}` },
      );
      if (error) {
        failed++;
        continue;
      }
      await createAdminClient()
        .from("hackathon_event_registration_members")
        .update({ parent_email_sent_at: new Date().toISOString() })
        .eq("id", member.id);
      sent++;
    } catch {
      failed++;
    }
    // Resend allows a few requests a second.
    await new Promise((done) => setTimeout(done, 600));
  }
  console.log(`Sent ${sent}, answered meanwhile ${answered}, failed ${failed}.`);
}

main().catch((error) => fail(error instanceof Error ? error.message : String(error)));
