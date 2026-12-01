import type { Metadata } from "next";

import { ParentView } from "@/components/hackathon/elemental/research/ParentView";
import { Page } from "@/components/hackathon/elemental/research/ui";
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { SHIFT_PAYMENT } from "@/lib/content/shift-cohort";
import { parentState, thaiShortDate } from "@/lib/hackathon/elemental/research";
import { findParentTarget } from "@/lib/supabase/hackathon-research";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: `ความยินยอมของผู้ปกครอง | ${ELEMENTAL.edition} Hackathon`,
  robots: { index: false, follow: false },
  // The URL holds the parent's link token: don't leak it to other sites.
  referrer: "no-referrer",
};

const EYEBROW = `${ELEMENTAL.series} · ${ELEMENTAL.edition}`;

/** A parent's sign-off from the emailed link. No account: the link is the key. */
export default async function ElementalParentPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const target = await findParentTarget(token);

  if (!target || target.registrationStatus === "cancelled") {
    return (
      <Page eyebrow={EYEBROW} title="ลิงก์นี้ใช้ไม่ได้แล้ว">
        <p>
          ลิงก์หมดอายุ หรือมีลิงก์ใหม่มาแทนแล้วค่ะ ถ้ายังไม่ได้ตอบ ขอลิงก์ใหม่จากนักเรียนได้เลยค่ะ
          ถ้าตอบไปแล้วและต้องการเปลี่ยนคำตอบเรื่องงานวิจัยหรือถอนความยินยอม ทักไลน์ {SHIFT_PAYMENT.lineId} ได้เลยค่ะ
        </p>
      </Page>
    );
  }

  return (
    <ParentView
      token={token}
      who={target.nickname || target.full_name}
      fullName={target.full_name}
      state={parentState(target)}
      research={target.parent_research_opt_in}
      linkUntil={target.parent_token_expires_at ? thaiShortDate(target.parent_token_expires_at) : null}
    />
  );
}
