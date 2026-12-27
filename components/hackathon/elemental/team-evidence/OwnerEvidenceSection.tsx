import { EL_GROUND } from "@/components/hackathon/poster/elemental/brand";
import type { ElementKey } from "@/lib/elemental/core/elements";
import { EVIDENCE_POLICY } from "@/lib/hackathon/elemental/team-evidence";
import { EVIDENCE_COPY as C } from "@/lib/hackathon/elemental/team-evidence-copy";
import { demoTeamEvidence } from "@/lib/hackathon/elemental/team-evidence-demo";
import { ELEMENTAL_EVENT_EDITION } from "@/lib/supabase/elemental";
import { loadTeamEvidence } from "@/lib/supabase/elemental-team-evidence";

import { TeamEvidenceResult } from "./TeamEvidenceList";

const G = EL_GROUND;

/**
 * "Teams on our problem" on an org's signed page, for problem owners and
 * judges (evidenceElementFor): the teams on the org's element, read-only,
 * without the real board's link. The preview org sees made-up teams.
 */
export async function OwnerEvidenceSection({ element, preview }: { element: ElementKey; preview: boolean }) {
  const result = preview
    ? ({ status: "ok", teams: demoTeamEvidence(element) } as const)
    : await loadTeamEvidence({ edition: ELEMENTAL_EVENT_EDITION, element, audience: "owner" });

  return (
    <section id="teams" className="mt-10 scroll-mt-6" aria-labelledby="teams-title">
      <h2 id="teams-title" className="text-[20px]" style={{ fontWeight: 500 }}>
        {C.ownerTitle(element)}
      </h2>
      <p className="mt-2 text-[16px] leading-[1.5]" style={{ color: G.secondary }}>
        {EVIDENCE_POLICY.owner.noteText ? C.ownerLead : C.ownerLeadCounts}
      </p>
      <p className="mt-1 text-[15px] leading-[1.5]" style={{ color: G.fine }}>
        {C.privacy}
      </p>
      <TeamEvidenceResult result={result} element={element} />
    </section>
  );
}
