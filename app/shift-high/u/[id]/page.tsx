import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ShiftHighShell } from "@/components/shift/high/map/ShiftHighShell";
import { SiteChrome } from "@/components/site/SiteChrome";
import { SkyMap } from "@/components/shift/high/map/SkyMap";
import { canSeeTree } from "@/lib/shift-high/progress";
import { getShiftHighViewer } from "@/lib/shift-high/viewer";
import { getAdminUser } from "@/lib/supabase/admin-users";
import { getTreeVisibility, listGrants } from "@/lib/supabase/shift-high-skills";
import { teamForUser } from "@/lib/supabase/shift-high-teams";
import { createServiceRoleClient } from "@/utils/supabase/server";

export const metadata: Metadata = {
  title: "สกิล | SHIFT High",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** First name only: students are minors, so a shared page never shows a full name. */
function firstName(fullName: string | null, username: string | null): string {
  const first = fullName?.trim().split(/\s+/)[0];
  return first || username || "นักเรียน";
}

/** A student's tree, shown only when they chose "anyone with the link", or to themselves and mentors. */
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();

  const db = createServiceRoleClient();
  const viewer = await getShiftHighViewer();
  const visibility = await getTreeVisibility(db, id);
  const trusted = viewer?.userId === id || Boolean(viewer?.isMentor);
  if (!canSeeTree(visibility, { isOwner: viewer?.userId === id, isMentor: Boolean(viewer?.isMentor) })) notFound();

  const student = await getAdminUser(db, id);
  if (!student) notFound();
  const [allGrants, team] = await Promise.all([listGrants(db, id), teamForUser(db, id)]);
  const ownStation = team?.station ?? null;
  // Someone with the link sees levels only: never the mentors' evidence notes, who granted them, or where the ship is.
  const grants = trusted ? allGrants : allGrants.map((g) => ({ ...g, evidence: "", grantedBy: null }));
  const station = trusted ? ownStation : null;
  const name = firstName(student.full_name, student.username);

  return (
    <SiteChrome src="shift-high" underNav>
      <ShiftHighShell
        tab="skills"
        title={`สกิลของ${name}`}
        lead="เลเวลทุกขั้นได้มาจากหลักฐานที่เมนเทอร์เห็นจริง"
        showMentor={Boolean(viewer?.isMentor)}
        inSite
      >
        <SkyMap grants={grants} station={station} signedIn={false} initialLayer="skills" ownerName={name} />
      </ShiftHighShell>
    </SiteChrome>
  );
}
