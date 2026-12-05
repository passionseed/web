/**
 * Ask paid Elemental sign-ups that haven't connected Discord to press
 * "เข้า Discord ด้วยบัญชีของเรา" on their seat page, and where the page can
 * bring a teammate, to bring one (lib/hackathon/elemental/discord-nudge.ts).
 *
 *   pnpm elemental:discord-nudge [--kind first|reminder|live|invite] [--buddy-subject owe|pass] [--html <file>]
 *     A dry run (the default). Reads the sign-ups and prints only totals:
 *     paid, linked, and how many would get each line, then one sample per
 *     line built from a made-up token (--html also writes each sample as a
 *     page, <file> with the line's name added). Sends nothing and writes
 *     nothing to the database.
 *
 *   pnpm elemental:discord-nudge --send [--kind first|reminder|live|invite] [--buddy-subject owe|pass]
 *     Sends. Only with Big's go. Prints counts only, never an address.
 *
 * Who: elemental-2026 sign-ups that are paid and haven't connected Discord
 * (discord_user_id is null), with or without a PassionSeed account.
 * --kind live (from 5 Dec, the event is on) has two lines: no account yet
 * (press the Discord button on the seat page), or an account (the seat link
 * opens the home: sign in with the email code, then press the button).
 * --kind invite reaches instead those who connected Discord but whom the bot
 * couldn't add (discord_error not_in_server), with the server's invite link
 * (ELEMENTAL_DISCORD_URL, in .env.production, not .env.local).
 * first and reminder (2 and 3 Dec, before the opening) give each one line:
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
import { writeFileSync } from "fs";
import { Resend } from "resend";

import { ELEMENTAL } from "../components/hackathon/poster/elemental/facts";
import { elementalCommunityLinks } from "../lib/hackathon/elemental/community-links";
import {
  discordInviteContent,
  discordNudgeContent,
  NUDGE_KINDS,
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
/** Made up, for the invite sample only. */
const DEMO_INVITE = "https://discord.gg/example";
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
      "id, pay_token, status, user_id, discord_user_id, discord_error, contact_email, amount_baht, member_count, team_id, buddy_pass_code, buddy_pass_from_registration_id",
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

/** live and invite dry runs: one sample per line, from a made-up token or invite. */
function printLiveSamples(kind: "live" | "invite", invite: string | null) {
  const samples =
    kind === "live"
      ? [false, true].map((hasAccount) => ({
          name: hasAccount ? "has-account" : "no-account",
          ...discordNudgeContent({ kind, variant: SAMPLE_VARIANTS["team-full"], payToken: DEMO_TOKEN, base: SITE, hasAccount }),
        }))
      : [{ name: "invite", ...discordInviteContent(DEMO_INVITE) }];
  if (kind === "invite") console.log(`Invite link in env: ${invite ? "set" : "NOT set (load .env.production to send)"}.`);
  const htmlPath = arg("html");
  for (const { name, subject, text, html } of samples) {
    console.log(`\n--- Sample: ${name}, made-up ${kind === "invite" ? "invite" : "token"} ---`);
    console.log(`Subject: ${subject}\n\n${text}`);
    if (htmlPath) writeFileSync(`${htmlPath.replace(/\.html?$/, "")}-${name}.html`, html);
  }
  console.log(`\nTo send (needs Big's go): pnpm elemental:discord-nudge --send --kind ${kind}`);
}

async function main() {
  const send = process.argv.includes("--send");
  const kindArg = arg("kind") ?? "first";
  if (!NUDGE_KINDS.includes(kindArg as NudgeKind)) fail(`--kind takes ${NUDGE_KINDS.join(", ")}.`);
  const kind = kindArg as NudgeKind;
  const invite = elementalCommunityLinks().discord;
  if (send && kind === "invite" && !invite) fail("ELEMENTAL_DISCORD_URL is not set (it is in .env.production).");
  const subjectArg = arg("buddy-subject") ?? "owe";
  if (subjectArg !== "owe" && subjectArg !== "pass") fail("--buddy-subject takes owe or pass.");
  const buddySubject: BuddySubject = subjectArg;

  const [rows, signUps] = await Promise.all([readPaid(), readSignUps()]);
  const ctx = nudgeContext(signUps);
  const nudges = pickDiscordNudges(rows, ctx, kind);
  const withAccount = rows.filter((r) => r.user_id).length;
  const connected = rows.filter((r) => r.discord_user_id).length;
  const notInServer = rows.filter((r) => r.discord_error === "not_in_server").length;
  const count = (name: NudgeVariantName) => nudges.filter((n) => n.variant.name === name).length;
  const askOne = nudges.filter((n) => n.variant.name === "team-open" && n.variant.ask === 1).length;
  const teamless = new Set(rows.filter((r) => !r.team_id).map((r) => r.pay_token));
  const noTeam = nudges.filter((n) => n.variant.name === "team-full" && teamless.has(n.payToken)).length;

  console.log(`${ELEMENTAL.edition} Discord nudge (${kind})${send ? "" : " (dry run: nothing is sent)"}`);
  console.log(`Paid ${rows.length} · With an account ${withAccount} · Discord connected ${connected} · Connected but not in the server ${notInServer}`);
  if (kind === "live" || kind === "invite") {
    const accounts = nudges.filter((n) => n.hasAccount).length;
    console.log(`Emails: ${nudges.length}.${kind === "live" ? ` no-account ${nudges.length - accounts} · has-account ${accounts}.` : ""}`);
  } else {
    console.log(NUDGE_VARIANTS.map((v) => `${v} ${count(v)}`).join(" · "));
    console.log(`Emails: ${nudges.length}. team-open asks for 1 friend in ${askOne}, 2 in ${count("team-open") - askOne}. team-full with no team: ${noTeam}.`);
  }

  if (!send && (kind === "live" || kind === "invite")) {
    printLiveSamples(kind, invite);
    return;
  }

  if (!send && (kind === "first" || kind === "reminder")) {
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
    console.log(`\nTo send (needs Big's go): pnpm elemental:discord-nudge --send --kind ${kind}${kind === "first" ? ` --buddy-subject ${buddySubject}` : ""}`);
    return;
  }

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) fail("RESEND_API_KEY is not set.");
  const from = process.env.RESEND_FROM_EMAIL || "hi@noreply.passionseed.org";
  const resend = new Resend(apiKey);
  let sent = 0;
  let failed = 0;
  for (const n of nudges) {
    const { subject, html, text } =
      kind === "invite"
        ? discordInviteContent(invite!)
        : discordNudgeContent({ kind, variant: n.variant, payToken: n.payToken, base: SITE, buddySubject, hasAccount: n.hasAccount });
    try {
      const { error } = await resend.emails.send({ from: `PassionSeed <${from}>`, to: [n.to], subject, html, text });
      if (error) failed++;
      else sent++;
    } catch {
      failed++;
    }
    await new Promise((done) => setTimeout(done, 600));
  }
  console.log(`Sent ${sent}, failed ${failed}.`);
}

main().catch((error) => fail(error instanceof Error ? error.message : String(error)));
