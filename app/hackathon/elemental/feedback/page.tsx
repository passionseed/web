import type { Metadata } from "next";
import Link from "next/link";

import { WorkshopFeedbackForm } from "@/components/hackathon/elemental/feedback/WorkshopFeedbackForm";
import { EL_FONT, EL_GROUND } from "@/components/hackathon/poster/elemental/brand";
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { openWorkshops, workshopByKey, WORKSHOPS } from "@/lib/hackathon/elemental/workshop-feedback";

/**
 * /hackathon/elemental/feedback?w=interview|build|present: a short,
 * anonymous form after each live workshop (workshop-feedback.ts). Without
 * ?w= it lists the workshops that have started. Not indexed.
 */
export const metadata: Metadata = {
  title: `${ELEMENTAL.edition} Hackathon: ฟีดแบ็กเวิร์กช็อป`,
  robots: { index: false, follow: false },
};

// The picker depends on the time of day.
export const dynamic = "force-dynamic";

const G = EL_GROUND;

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-screen" style={{ background: G.bg, color: G.text, fontFamily: EL_FONT.body }}>
      <div className="mx-auto max-w-[560px] px-4 pb-20 pt-12 sm:px-5 sm:pt-16">{children}</div>
    </main>
  );
}

function Tag({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-[13px] uppercase tracking-[0.08em]" style={{ fontFamily: EL_FONT.mono, color: G.fine }}>
      {children}
    </p>
  );
}

export default async function WorkshopFeedbackPage({ searchParams }: { searchParams: Promise<{ w?: string | string[] }> }) {
  const sp = await searchParams;
  const workshop = workshopByKey(Array.isArray(sp.w) ? sp.w[0] : sp.w);

  if (!workshop) {
    const open = openWorkshops(new Date());
    const list = open.length ? open : WORKSHOPS;
    return (
      <Shell>
        <Tag>[{ELEMENTAL.edition} · ฟีดแบ็ก]</Tag>
        <h1 className="mt-3 text-[30px] leading-[1.3]" style={{ fontFamily: EL_FONT.display, fontWeight: 300 }}>
          เวิร์กช็อปไหน
        </h1>
        <ul className="mt-6 space-y-3">
          {list.map((w) => (
            <li key={w.key}>
              <Link
                href={`/hackathon/elemental/feedback?w=${w.key}`}
                className="block rounded-lg p-4 transition-colors"
                style={{ border: `1px solid ${G.rule}` }}
              >
                <span className="block text-[19px]">{w.th}</span>
                <span className="mt-1 block text-[15px]" style={{ color: G.secondary }}>
                  {w.whenTh} · {w.hostTh}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </Shell>
    );
  }

  return (
    <Shell>
      <Tag>[{ELEMENTAL.edition} · เวิร์กช็อป]</Tag>
      <h1 className="mt-3 text-[30px] leading-[1.3]" style={{ fontFamily: EL_FONT.display, fontWeight: 300 }}>
        {workshop.th}
      </h1>
      <p className="mt-2 text-[16px]" style={{ color: G.secondary }}>
        {workshop.whenTh} · {workshop.hostTh}
      </p>
      <p className="mt-4 text-[17px] leading-[1.6]" style={{ color: G.secondary }}>
        ใช้เวลาประมาณ 1 นาที ไม่ต้องใส่ชื่อ ตอบตรงๆ ได้เลย
      </p>
      <div className="mt-8">
        <WorkshopFeedbackForm workshop={workshop.key} />
      </div>
    </Shell>
  );
}
