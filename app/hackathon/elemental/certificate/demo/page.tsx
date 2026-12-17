import type { Metadata } from "next";
import Link from "next/link";

import { trirong } from "@/components/hackathon/elemental/fonts";
import type { ElementKey } from "@/components/hackathon/elemental/media";
import { DemoCertificateApp } from "@/components/hackathon/elemental/certificate/CertificateApp";
import { CertificateSignedOut } from "@/components/hackathon/elemental/certificate/CertificateGates";
import { CertificateShell } from "@/components/hackathon/elemental/certificate/ui";
import { EL_FONT, EL_GROUND as G } from "@/components/hackathon/poster/elemental/brand";
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { isElementKey } from "@/lib/elemental/core/elements";
import { isCertificateKind, type CertificateKind } from "@/lib/hackathon/elemental/certificate";
import type { CertificatePageState, FeedbackRecord } from "@/lib/hackathon/elemental/feedback";

export const metadata: Metadata = {
  title: "เกียรติบัตร Elemental (ตัวอย่าง)",
  robots: { index: false, follow: false },
};

/**
 * The certificate flow with made-up data, for review on a preview build
 * (previews have no database or sign-in). Nothing is saved; every image is
 * marked ตัวอย่าง / SAMPLE. ?state=, ?element= and ?kind= pick what to look at.
 */

const STATES = {
  new: "ยังไม่ตอบ",
  draft: "ตอบค้างไว้",
  done: "ส่งแล้ว (กลับมาดู)",
  no_handin: "ทีมไม่มีผลงาน",
  parent: "รอผู้ปกครอง",
  signin: "ยังไม่เข้าระบบ",
} as const;
type DemoState = keyof typeof STATES;

const SAMPLE_NAME = "ณัฐณิชา ตัวอย่าง";
const SAMPLE_TEAM = "น้ำใสไร้สารพิษ";

function fixture(state: DemoState, element: ElementKey | null, kind: CertificateKind): CertificatePageState {
  const now = new Date().toISOString();
  const draft: FeedbackRecord = {
    answers: { overall: 4, recommend: 8, reasons: ["real_problem", "mentors", "time"], reasonOther: "ได้เพื่อนต่างโรงเรียน", projectStage: "working" },
    step: 2,
    certificateName: null,
    submittedAt: null,
    updatedAt: now,
  };
  const done: FeedbackRecord = { answers: { overall: 5, recommend: 9 }, step: 4, certificateName: SAMPLE_NAME, submittedAt: now, updatedAt: now };
  return {
    gate: state === "no_handin" ? "no_handin" : state === "parent" ? "parent" : "open",
    handInHref: state === "no_handin" ? "/hackathon/join/demo/hand-in" : null,
    galleryQr: true,
    facts: { suggestedName: SAMPLE_NAME, teamName: SAMPLE_TEAM, element, kind },
    feedback: state === "draft" ? draft : state === "done" ? done : null,
  };
}

export default async function CertificateDemoPage({ searchParams }: { searchParams: Promise<{ state?: string; element?: string; kind?: string }> }) {
  const sp = await searchParams;
  const state: DemoState = sp.state && sp.state in STATES ? (sp.state as DemoState) : "new";
  const element: ElementKey = isElementKey(sp.element) ? sp.element : "water";
  const kind: CertificateKind = isCertificateKind(sp.kind) ? sp.kind : "participation";
  const href = (s: DemoState, e: ElementKey) => `/hackathon/elemental/certificate/demo?state=${s}&element=${e}${kind === "participation" ? "" : `&kind=${kind}`}`;

  const switcher = (
    <details className="border-b text-[13px]" style={{ borderColor: G.rule, backgroundColor: "#16130f", color: G.secondary, fontFamily: EL_FONT.body }}>
      <summary className="mx-auto flex min-h-[40px] max-w-xl cursor-pointer items-center gap-2 px-4 sm:px-6" style={{ fontFamily: EL_FONT.mono }}>
        [ DEMO ] ไม่บันทึกอะไร · {STATES[state]} · {element}
      </summary>
      <div className="mx-auto max-w-xl space-y-2 px-4 pb-3 sm:px-6">
        <p className="flex flex-wrap gap-x-3 gap-y-1">
          {(Object.keys(STATES) as DemoState[]).map((s) => (
            <Link key={s} href={href(s, element)} className="inline-flex min-h-[32px] items-center underline underline-offset-4" style={{ color: s === state ? G.text : G.secondary }}>
              {STATES[s]}
            </Link>
          ))}
        </p>
        <p className="flex flex-wrap gap-x-3 gap-y-1">
          {ELEMENTAL.elements.map((e) => (
            <Link key={e.key} href={href(state, e.key)} className="inline-flex min-h-[32px] items-center underline underline-offset-4" style={{ color: e.key === element ? G.text : G.secondary }}>
              {e.th}
            </Link>
          ))}
        </p>
      </div>
    </details>
  );

  if (state === "signin") {
    return (
      <div className={trirong.variable}>
        {switcher}
        <CertificateSignedOut demo />
      </div>
    );
  }
  return (
    <div className={trirong.variable}>
      <CertificateShell>
        {switcher}
        <DemoCertificateApp state={fixture(state, element, kind)} element={element} draftKey={`demo-${state}-${element}-${kind}`} />
      </CertificateShell>
    </div>
  );
}
