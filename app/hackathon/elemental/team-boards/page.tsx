import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

import { ELEMENT_CHAPTERS, elementLabel } from "@/components/hackathon/elemental/media";
import { SignOutToDiscord } from "@/components/hackathon/elemental/team-evidence/SignOutToDiscord";
import { TeamEvidenceNotice, TeamEvidenceResult } from "@/components/hackathon/elemental/team-evidence/TeamEvidenceList";
import { EL_FONT, EL_GROUND } from "@/components/hackathon/poster/elemental/brand";
import { ELEMENT_KEYS, isElementKey, type ElementKey } from "@/lib/elemental/core/elements";
import { EVIDENCE_COPY as C } from "@/lib/hackathon/elemental/team-evidence-copy";
import { ELEMENTAL_EVENT_EDITION } from "@/lib/supabase/elemental";
import { checkMentorAccess, type MentorRefusal } from "@/lib/supabase/elemental-mentor-access";
import { loadTeamEvidence } from "@/lib/supabase/elemental-team-evidence";
import { createClient } from "@/utils/supabase/server";

// Who is signed in and every team's board change by the minute.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "บอร์ดของทุกทีม | Elemental Hackathon",
  robots: { index: false, follow: false },
};

const PATH = "/hackathon/elemental/team-boards";
const SIGN_IN_HREF = `/login?next=${encodeURIComponent(PATH)}`;
const G = EL_GROUND;

function Shell({ children }: { children: ReactNode }) {
  return (
    <main className="min-h-screen" style={{ background: G.bg, color: G.text, fontFamily: EL_FONT.body }}>
      <div className="mx-auto max-w-[640px] px-5 pb-16 pt-8" lang="th">
        <p className="text-[15px]" style={{ fontFamily: EL_FONT.mono, color: G.fine }}>
          Elemental Hackathon
        </p>
        <h1 className="mt-2 text-[30px] leading-[1.25]" style={{ fontFamily: EL_FONT.display, fontWeight: 300 }}>
          {C.mentorTitle}
        </h1>
        {children}
      </div>
    </main>
  );
}

function Gate({ reason }: { reason: MentorRefusal }) {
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
          href={SIGN_IN_HREF}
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
      {reason === "no_discord" && <SignOutToDiscord next={SIGN_IN_HREF} label={C.gate.signIn} />}
    </div>
  );
}

function ElementTabs({ current, counts }: { current: ElementKey; counts: Record<ElementKey, number> }) {
  return (
    <nav className="-mx-5 mt-6 overflow-x-auto px-5" aria-label="ธาตุ">
      <ul className="flex gap-2">
        {ELEMENT_KEYS.map((key) => {
          const chapter = ELEMENT_CHAPTERS.find((c) => c.key === key);
          const on = key === current;
          return (
            <li key={key} className="flex-none">
              <Link
                href={`${PATH}?el=${key}`}
                aria-current={on ? "page" : undefined}
                className="inline-flex min-h-[44px] items-center gap-2 px-3 text-[16px]"
                style={{ border: `1px solid ${on ? (chapter?.color ?? G.outline) : G.rule}`, color: on ? G.text : G.secondary }}
              >
                {elementLabel(chapter?.th ?? key)}
                <span className="tabular-nums" style={{ color: G.fine }}>
                  {counts[key]}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/**
 * /hackathon/elemental/team-boards: every team's board as blocks, for
 * mentors and staff (Big, 2026-12-04). Sign in with Discord; the server checks
 * the Elemental server's roles (elemental-mentor-access.ts). One element at a
 * time (?el=), read-only, with a link to each team's real board, which
 * mentors can already open. No names, handles, authors or contacts: the same
 * redaction as the owners' view (team-evidence.ts).
 */
export default async function TeamBoardsPage({ searchParams }: { searchParams: Promise<{ el?: string | string[] }> }) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const access = await checkMentorAccess(user, ELEMENTAL_EVENT_EDITION);
  if (!access.ok) {
    return (
      <Shell>
        <Gate reason={access.reason} />
      </Shell>
    );
  }

  const params = await searchParams;
  const el = Array.isArray(params.el) ? params.el[0] : params.el;
  const element: ElementKey = isElementKey(el) ? el : ELEMENT_KEYS[0];
  const result = await loadTeamEvidence({ edition: ELEMENTAL_EVENT_EDITION, element, audience: "mentor" });

  return (
    <Shell>
      <p className="mt-2 text-[16px] leading-[1.5]" style={{ color: G.secondary }}>
        {C.mentorLead}
      </p>
      <p className="mt-1 text-[15px] leading-[1.5]" style={{ color: G.fine }}>
        {C.privacy}
      </p>
      <TeamEvidenceResult result={result} element={element} above={result.status === "ok" ? <ElementTabs current={element} counts={result.counts} /> : null} />
    </Shell>
  );
}
