/**
 * The Elemental problem-owner kit, for the team.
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
 * Links are signed with the production B2 key, so the script reads
 * .env.production (see package.json). A link made with another key won't
 * open the upload form on passionseed.org.
 */
import { b2 } from "../lib/backblaze";
import { isValidOrg, ownerKitPath, parseOwnerElement, signOwnerLink } from "../lib/hackathon/elemental/owner-link";

const SITE = "https://www.passionseed.org";

async function main() {
  const [command, org, el] = process.argv.slice(2);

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

  console.error("Usage: pnpm elemental:owner-kit link <org> [element] | list [org]");
  process.exit(1);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
