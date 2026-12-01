/**
 * Puts every problem owner who already has a mentor profile on the Elemental
 * mentor list (public.elemental_mentors), with their problem's element. The
 * owner page does this on every save of mentor times; this catches owners
 * who saved before the mentor door migration was applied. Safe to run again.
 *
 *   dotenv -e .env.production -o -- pnpm exec tsx scripts/elemental/list-mentors.ts           # what it would do
 *   dotenv -e .env.production -o -- pnpm exec tsx scripts/elemental/list-mentors.ts --apply   # writes
 *
 * Reads the owner folders in the bucket (lib/hackathon/elemental/owner-admin.ts)
 * and prints org slugs and counts only: no names or emails.
 */
import { parseOwnerElement } from "@/lib/hackathon/elemental/owner-link";
import { loadOwnerAdminRows } from "@/lib/hackathon/elemental/owner-admin";
import { listElementalMentor } from "@/lib/supabase/elemental-mentor-door";

async function main(): Promise<number> {
  const apply = process.argv.includes("--apply");
  const rows = (await loadOwnerAdminRows()).filter((r) => r.mentor);
  let listed = 0;
  for (const r of rows) {
    const element = parseOwnerElement(r.element);
    console.log(`${apply ? "listing" : "would list"} ${r.org} (${element ?? "no element"}${r.mentor!.approved ? "" : ", waiting for approval"})`);
    if (apply && (await listElementalMentor(r.mentor!.id, element))) listed += 1;
  }
  console.log(apply ? `Listed ${listed} of ${rows.length}.` : `${rows.length} to list. Run again with --apply to write.`);
  return apply && listed < rows.length ? 1 : 0;
}

main().then(
  (code) => process.exit(code),
  (error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  }
);
