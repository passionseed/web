import Link from "next/link";

import { SignOutToDiscord } from "@/components/hackathon/elemental/team-evidence/SignOutToDiscord";
import { TeamEvidenceNotice } from "@/components/hackathon/elemental/team-evidence/TeamEvidenceList";
import { EL_GROUND as G } from "@/components/hackathon/poster/elemental/brand";
import { EVIDENCE_COPY as C } from "@/lib/hackathon/elemental/team-evidence-copy";
import type { MentorRefusal } from "@/lib/supabase/elemental-mentor-access";

/** Why a staff-only Elemental page refused (checkMentorAccess), and how to get in. `path` is where to come back after sign-in. */
export function MentorGate({ reason, path }: { reason: MentorRefusal; path: string }) {
  const signInHref = `/login?next=${encodeURIComponent(path)}`;
  if (reason === "signed_out") {
    return (
      <div className="mt-6">
        <p className="text-[18px]" style={{ fontWeight: 500 }}>
          {C.gate.signedOutTitle}
        </p>
        <p className="mt-1 text-[17px] leading-[1.55]" style={{ color: G.secondary }}>
          {C.gate.signedOut}
        </p>
        <Link
          href={signInHref}
          className="mt-5 flex min-h-[56px] w-full items-center justify-center px-4 text-[18px]"
          style={{ background: G.action, color: G.actionInk, fontWeight: 500 }}
        >
          {C.gate.signIn}
        </Link>
      </div>
    );
  }
  const text = { no_discord: C.gate.noDiscord, not_member: C.gate.notMember, no_role: C.gate.noRole, unavailable: C.gate.unavailable }[reason];
  return (
    <div className="mt-6">
      <TeamEvidenceNotice alert={reason === "unavailable"}>{text}</TeamEvidenceNotice>
      {reason === "no_discord" && <SignOutToDiscord next={signInHref} label={C.gate.signIn} />}
    </div>
  );
}
