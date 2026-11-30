import type { Metadata } from "next";

import { ParticipantsDashboard } from "@/components/admin/hackathon/elemental/ParticipantsDashboard";
import { DashSection, QuietNotice } from "@/components/admin/hackathon/elemental/ProgressMeter";
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { requireAdmin } from "@/lib/admin/requireAdmin";
import type { ParticipantRow } from "@/lib/hackathon/elemental/participants";
import { ELEMENTAL_TARGETS } from "@/lib/hackathon/elemental/targets";
import { listParticipantRows } from "@/lib/supabase/elemental-participants";

// Reads Supabase on every request, never at build time.
export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Elemental participants" };

async function load(): Promise<ParticipantRow[] | null> {
  try {
    return await listParticipantRows(ELEMENTAL.slug);
  } catch (error) {
    console.error("[admin/hackathon/participants] failed to load", error);
    return null;
  }
}

export default async function AdminHackathonParticipantsPage() {
  await requireAdmin();
  const rows = await load();

  if (!rows) {
    return (
      <DashSection id="participants" title="Participants">
        <QuietNotice>Sign-ups didn&apos;t load. Check the server log.</QuietNotice>
      </DashSection>
    );
  }
  if (!rows.some((r) => r.status !== "cancelled")) {
    return (
      <DashSection id="participants" title="Participants">
        <QuietNotice>No sign-ups yet.</QuietNotice>
      </DashSection>
    );
  }

  // The rows carry no names or contacts: ages, grades, school names, timestamps and channels only.
  return (
    <ParticipantsDashboard
      rows={rows}
      nowIso={new Date().toISOString()}
      target={ELEMENTAL_TARGETS.seats.target}
      closesOn={ELEMENTAL_TARGETS.registrationClosesOn}
      paceStart={ELEMENTAL_TARGETS.seats.paceStart}
    />
  );
}
