import type { Metadata } from "next";

import { QaLinkPicker } from "@/components/hackathon/elemental/owner-kit/QaLinkPicker";
import { EL_FONT, EL_GROUND } from "@/components/hackathon/poster/elemental/brand";
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { readQaLink } from "@/lib/hackathon/elemental/owner-qa-link";
import { loadQaLinkOwner, loadQaLinkState } from "@/lib/hackathon/elemental/owner-qa-link-state";

/**
 * /hackathon/elemental/qa?o=&el=&n=&s=: one org's group Q&A, from the signed
 * link staff send it (owner-qa-link.ts). No login. Not indexed.
 */
export const metadata: Metadata = {
  title: `${ELEMENTAL.edition} Hackathon: เลือกเวลา Q&A`,
  robots: { index: false, follow: false },
};

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-screen" style={{ background: EL_GROUND.bg, color: EL_GROUND.text, fontFamily: EL_FONT.body }}>
      {children}
    </main>
  );
}

export default async function QaLinkPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);
  const raw = { o: one(params.o), el: one(params.el), n: one(params.n), s: one(params.s) };
  const link = readQaLink(raw);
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
  const owner = await loadQaLinkOwner(link);
  const state = await loadQaLinkState(link, owner.session, new Date());
  return (
    <Shell>
      <QaLinkPicker
        link={{ o: link.org, s: link.signature, ...(link.element ? { el: link.element } : {}), ...(link.name ? { n: link.name } : {}) }}
        name={owner.name}
        initial={state}
      />
    </Shell>
  );
}
