import type { Metadata } from "next";

import { OwnerLinkPage } from "@/components/hackathon/elemental/owner-kit/OwnerLinkPage";
import { OwnerEvidenceSection } from "@/components/hackathon/elemental/team-evidence/OwnerEvidenceSection";
import { EL_FONT, EL_GROUND } from "@/components/hackathon/poster/elemental/brand";
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { readQaLink, rolesCode } from "@/lib/hackathon/elemental/owner-qa-link";
import { loadLinkPage } from "@/lib/hackathon/elemental/owner-qa-link-state";
import { evidenceElementFor } from "@/lib/hackathon/elemental/team-evidence";

/**
 * /hackathon/elemental/qa?o=&el=&n=&r=&s=: one org's own page, from the
 * signed link staff send it (owner-qa-link.ts). No login. Not indexed.
 * Problem owners and judges also see the teams on their element, read-only
 * (team-evidence.ts).
 */
export const metadata: Metadata = {
  title: `${ELEMENTAL.edition} Hackathon: เวลาของคุณ`,
  robots: { index: false, follow: false },
};

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-screen" style={{ background: EL_GROUND.bg, color: EL_GROUND.text, fontFamily: EL_FONT.body }}>
      {children}
    </main>
  );
}

export default async function OwnerLinkRoute({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);
  const link = readQaLink({ o: one(params.o), el: one(params.el), n: one(params.n), r: one(params.r), s: one(params.s) });
  if (!link) {
    return (
      <Shell>
        <div className="mx-auto max-w-[560px] px-5 pt-16">
          <h1 className="text-[28px] leading-[1.3]" style={{ fontFamily: EL_FONT.display, fontWeight: 300 }}>
            ลิงก์นี้ไม่ครบ
          </h1>
          <p className="mt-3 text-[18px] leading-[1.6]" style={{ color: EL_GROUND.secondary }}>
            ลองเปิดจากข้อความที่ทีมงานส่งให้อีกครั้ง หรือทักทีมงานเพื่อขอลิงก์ใหม่
          </p>
        </div>
      </Shell>
    );
  }
  const state = await loadLinkPage(link);
  const code = rolesCode(link.roles);
  // The signed roles only (r=), never the ones the org's own confirmation adds: staff decide who reads teams.
  const teamsElement = evidenceElementFor({ roles: link.roles, element: link.element ?? state.element });
  return (
    <Shell>
      <OwnerLinkPage
        link={{ o: link.org, s: link.signature, ...(link.element ? { el: link.element } : {}), ...(link.name ? { n: link.name } : {}), ...(code === "q" ? {} : { r: code }) }}
        initial={state}
      >
        {teamsElement && <OwnerEvidenceSection element={teamsElement} preview={state.preview} />}
      </OwnerLinkPage>
    </Shell>
  );
}
