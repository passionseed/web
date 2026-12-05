/**
 * The Elemental problem-owner kit, for the team.
 *
 *   pnpm elemental:owner-kit qa-link <org> [element] [--name "..."] [--roles qj]
 *     Prints the org's own page (roles, its Q&A and judging times, key dates;
 *     no login). --name is the name shown, for an org with no confirmation.
 *
 *   pnpm elemental:owner-kit judge <org> <element> <HH:MM>
 *     Staff set an org's judging slot on Fri 11 Dec.
 *
 *   pnpm elemental:owner-kit qa-meet <https://meet.google.com/...>
 *     Sets the one Meet room every owner Q&A uses (kept at a private key).
 *
 *   pnpm elemental:owner-kit link <org> [earth|water|air|fire|aether]
 *     Prints the upload link to send one organisation. The org is a short
 *     slug (mekong-school); their files land under elemental-owners/<org>/.
 *     The link ends in openExternalBrowser=1, so LINE opens it in Safari or
 *     Chrome instead of its in-app browser, which drops long uploads. The
 *     page ignores that parameter and the signature doesn't cover it.
 *
 *   pnpm elemental:owner-kit list [org]
 *     Lists what owners have uploaded, newest last, with public URLs.
 *
 *   pnpm elemental:owner-kit prefill <org> [--name "..."] [--title "..."] [--credit "..."] [--roles clip,judge,demoDay,mentor] [--dry-run]
 *     Starts the org's confirm form with what we already know, so the owner
 *     only checks it, adds their email, ticks the terms and saves. Stored per
 *     org, so links already sent pick it up. Each run replaces the whole
 *     record. Roles named are ticked, the rest not; without --roles the form
 *     keeps its default (clip ticked). Never takes an email. Once the owner
 *     has saved, the form shows their answers instead. --dry-run prints the
 *     record and writes nothing.
 *
 *   pnpm elemental:owner-kit prefill <org> --show
 *   pnpm elemental:owner-kit prefill <org> --clear
 *     Prints the org's prefill, or deletes it.
 *
 * Links are signed with the production B2 key, so the script reads
 * .env.production (see package.json). A link made with another key won't
 * open the upload form on passionseed.org.
 */
import { parseArgs } from "node:util";

import { b2 } from "../lib/backblaze";
import { ownerConfirmPrefix } from "../lib/hackathon/elemental/owner-confirm";
import { isValidOrg, ownerKitPath, parseOwnerElement, signOwnerLink } from "../lib/hackathon/elemental/owner-link";
import { checkQaStaff, cleanQaName } from "../lib/hackathon/elemental/owner-qa";
import { checkJudgePick, findJudgeClash, JUDGE_MINUTES } from "../lib/hackathon/elemental/owner-judge";
import { loadJudgeSlots, saveJudge } from "../lib/hackathon/elemental/owner-judge-store";
import { parseRolesCode, qaLinkPath, signQaLink } from "../lib/hackathon/elemental/owner-qa-link";
import { saveQaStaffDefault } from "../lib/hackathon/elemental/owner-qa-store";
import { checkOwnerPrefill, ownerPrefillPrefix, prefillRolesFromList } from "../lib/hackathon/elemental/owner-prefill";
import { clearOwnerPrefill, loadOwnerPrefill, saveOwnerPrefill } from "../lib/hackathon/elemental/owner-prefill-store";

const SITE = "https://www.passionseed.org";

const PREFILL_USAGE =
  'Usage: prefill <org> [--name "..."] [--title "..."] [--credit "..."] [--roles clip,judge,demoDay,mentor] [--dry-run]\n' +
  "       prefill <org> --show | --clear";

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

async function prefill(args: string[]) {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: {
      name: { type: "string" },
      title: { type: "string" },
      credit: { type: "string" },
      roles: { type: "string" },
      show: { type: "boolean" },
      clear: { type: "boolean" },
      "dry-run": { type: "boolean" },
    },
  });
  const [org, ...extra] = positionals;
  if (!isValidOrg(org) || extra.length > 0) fail(PREFILL_USAGE);
  const writing = [values.name, values.title, values.credit, values.roles].some((v) => v !== undefined);
  if ([writing, values.show, values.clear].filter(Boolean).length !== 1) fail(PREFILL_USAGE);
  if (values["dry-run"] && !writing) fail("--dry-run only goes with --name, --title, --credit or --roles.");

  if (values.show) {
    const record = await loadOwnerPrefill(org);
    console.log(record ? JSON.stringify(record, null, 2) : `No prefill for ${org}.`);
    return;
  }
  if (values.clear) {
    const removed = await clearOwnerPrefill(org);
    console.log(removed > 0 ? `Deleted the prefill for ${org}.` : `No prefill for ${org}.`);
    return;
  }

  const rolesCheck = values.roles === undefined ? null : prefillRolesFromList(values.roles);
  if (rolesCheck && !rolesCheck.ok) fail(rolesCheck.error);
  const check = checkOwnerPrefill(
    { name: values.name, title: values.title, credit: values.credit, roles: rolesCheck?.roles },
    new Date().toISOString()
  );
  if (!check.ok) fail(check.error);
  const json = JSON.stringify(check.value, null, 2);
  if (values["dry-run"]) {
    console.log(`Dry run, nothing written. The prefill for ${org} would be:\n${json}`);
    return;
  }

  const others = (await b2.listObjects(`elemental-owners/${org}/`)).filter((o) => !o.key.startsWith(ownerPrefillPrefix(org)));
  await saveOwnerPrefill(org, check.value);
  console.log(`Saved the prefill for ${org}:\n${json}`);
  if (others.some((o) => o.key.startsWith(ownerConfirmPrefix(org)))) {
    console.log(`Note: ${org} has already confirmed, so their form shows their own answers, not this.`);
  } else if (others.length === 0) {
    console.log(`Note: nothing else is stored for ${org} yet. Check that "${org}" is the o= part of the link you sent.`);
  }
}

/**
 * `qa-link <org> [element] [--name "..."] [--roles qj]`: the org's own page,
 * no login (lib/hackathon/elemental/owner-qa-link.ts). --name is the name
 * shown, for an org with no saved confirmation. --roles are the roles staff
 * agreed with them, letters in this order: o owner, q Q&A, j judge, d Demo Day
 * (default q). Org "preview-demo" is a page that never saves: for previews.
 */
async function qaLink(args: string[]) {
  const { values, positionals } = parseArgs({ args, options: { name: { type: "string" }, roles: { type: "string" } }, allowPositionals: true });
  const [org, el] = positionals;
  if (!isValidOrg(org)) fail('Usage: qa-link <org> [element] [--name "..."] [--roles qj]. The org is lowercase letters, digits and dashes.');
  const element = parseOwnerElement(el);
  if (el && !element) fail(`Unknown element "${el}". Use earth, water, air, fire or aether.`);
  const name = values.name === undefined ? null : cleanQaName(values.name);
  if (values.name !== undefined && name !== values.name) fail(`--name must be 1 to 60 characters, single spaces, no < or >: "${values.name}"`);
  const roles = parseRolesCode(values.roles ?? "q");
  if (!roles || roles.length === 0) fail(`--roles must be letters from "oqjd" in that order, like qj: "${values.roles}"`);
  const url = `${SITE}${qaLinkPath({ org, element, name, roles, signature: signQaLink(org, element, name, roles) })}&openExternalBrowser=1`;
  // Same check as `link`: a link signed with a key the live site doesn't have opens as "ลิงก์นี้ไม่ครบ".
  const page = await fetch(url).then((r) => r.text());
  if (!page.includes('data-qa-link="ok"')) {
    fail(`${url}\n\nThis link does NOT open the page on ${SITE} (the page isn't live yet, or the local key doesn't match production). Don't send it.`);
  }
  console.log(url);
}

/** `judge <org> <element> <HH:MM>`: staff set an org's judging slot on Fri 11 Dec, e.g. one agreed by email. */
async function judgeSlot(args: string[]) {
  const [org, el, time] = args;
  const element = parseOwnerElement(el);
  if (!isValidOrg(org) || !element) fail("Usage: judge <org> <element> <HH:MM>, like judge dr-jen fire 15:00");
  const check = checkJudgePick({ time });
  if (!check.ok) fail(check.error);
  const clash = findJudgeClash({ startsAt: check.value.startsAt, element }, (await loadJudgeSlots()).filter((s) => s.org !== org));
  if (clash) fail(`Overlaps ${clash.org} (${clash.element}) at ${clash.startsAt}. Move that one first.`);
  await saveJudge({ v: 1, org, element, startsAt: check.value.startsAt, minutes: JUDGE_MINUTES, savedAt: new Date().toISOString(), via: "staff" });
  console.log(`Saved: ${org} (${element}) judges on Fri 11 Dec at ${time}.`);
}

async function main() {
  const [command, org, el] = process.argv.slice(2);

  if (command === "prefill") return prefill(process.argv.slice(3));

  if (command === "link") {
    if (!isValidOrg(org)) {
      console.error("Usage: link <org> [element]. The org is lowercase letters, digits and dashes, like mekong-school.");
      process.exit(1);
    }
    const element = parseOwnerElement(el);
    if (el && !element) {
      console.error(`Unknown element "${el}". Use earth, water, air, fire or aether.`);
      process.exit(1);
    }
    const url = `${SITE}${ownerKitPath(org, element, signOwnerLink(org, element))}&openExternalBrowser=1`;
    // A link signed with a key the live site doesn't have looks fine here but opens as
    // "ลิงก์อัปโหลดนี้ไม่ครบ". On 28 Nov a stale .env.production (dev B2 key) sent ~15 dead
    // links, so check the live page before anyone copies the link.
    const page = await fetch(url).then((r) => r.text());
    if (!page.includes('type="file"')) {
      console.error(
        `${url}\n\nThis link does NOT open the upload form on ${SITE}. The local B2_APPLICATION_KEY doesn't match production.\n` +
          "Get the production key (`vercel env pull <tmpfile> --environment=production`), run again with it, and don't send this link."
      );
      process.exit(1);
    }
    console.log(url);
    return;
  }

  if (command === "qa-link") return qaLink(process.argv.slice(3));

  if (command === "judge") return judgeSlot(process.argv.slice(3));

  if (command === "qa-meet") {
    // The one Google Meet room every owner Q&A uses unless staff set its own on the admin page.
    const check = checkQaStaff({ host: "", meetUrl: org });
    if (!check.ok || !check.value.meetUrl) fail("Usage: qa-meet https://meet.google.com/abc-defg-hij");
    await saveQaStaffDefault(check.value);
    console.log("Saved the default Meet room for owner Q&As.");
    return;
  }

  if (command === "list") {
    if (org && !isValidOrg(org)) {
      console.error(`Invalid org "${org}".`);
      process.exit(1);
    }
    const objects = await b2.listObjects(org ? `elemental-owners/${org}/` : "elemental-owners/");
    if (objects.length === 0) {
      console.log("No uploads yet.");
      return;
    }
    for (const o of objects) {
      const mb = (o.size / 1024 / 1024).toFixed(1).padStart(8);
      console.log(`${o.lastModified?.toISOString() ?? ""}  ${mb} MB  ${b2.publicUrl(o.key)}`);
    }
    return;
  }

  console.error('Usage: pnpm elemental:owner-kit link <org> [element] | qa-link <org> [element] [--name ...] [--roles qj] | judge <org> <element> <HH:MM> | qa-meet <url> | list [org] | prefill <org> [...]');
  process.exit(1);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
