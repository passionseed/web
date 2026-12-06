import type { Metadata } from "next";
import { cookies } from "next/headers";

import { ParentView } from "@/components/hackathon/elemental/research/ParentView";
import { Page } from "@/components/hackathon/elemental/research/ui";
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { SHIFT_PAYMENT } from "@/lib/content/shift-cohort";
import { parentFormId, parentTokenFrom } from "@/lib/hackathon/elemental/parent-session";
import { parentState } from "@/lib/hackathon/elemental/research";
import { findParentTarget } from "@/lib/supabase/hackathon-research";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: `ความยินยอมของผู้ปกครอง | ${ELEMENTAL.edition} Hackathon`,
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

const EYEBROW = `${ELEMENTAL.series} · ${ELEMENTAL.edition}`;

/**
 * A parent's sign-off. No account: the emailed link
 * (/hackathon/elemental/parent/<token>, a route) puts its token in a
 * short-lived httpOnly cookie and comes here, so the address bar holds no
 * token (lib/hackathon/elemental/parent-session.ts). The form carries an id
 * made from this token, so it only ever answers for this child, even after
 * another child's link replaced the cookie (parentFormId).
 */
export default async function ElementalParentPage() {
  const token = parentTokenFrom((await cookies()).getAll());

  if (!token) {
    return (
      <Page eyebrow={EYEBROW} title="เปิดลิงก์จากอีเมลอีกครั้งนะคะ">
        <p>
          หน้านี้เปิดค้างไว้นานเกินไป หรือยังไม่ได้เปิดจากลิงก์ในอีเมลค่ะ กดลิงก์ในอีเมลที่ได้รับเพื่อเปิดหน้านี้อีกครั้งนะคะ
          ถ้าหาอีเมลไม่เจอ ขอลิงก์ใหม่จากนักเรียน หรือทักไลน์ {SHIFT_PAYMENT.lineId} ได้เลยค่ะ
        </p>
      </Page>
    );
  }

  const target = await findParentTarget(token);
  if (!target || target.registrationStatus === "cancelled") {
    return (
      <Page eyebrow={EYEBROW} title="ลิงก์นี้ใช้ไม่ได้แล้ว">
        <p>
          ลิงก์นี้เป็นลิงก์เก่าค่ะ ถ้ายังไม่ได้ตอบ เปิดลิงก์ในอีเมลฉบับล่าสุด หรือขอลิงก์ใหม่จากนักเรียนได้เลยค่ะ
          ถ้าตอบไปแล้วและต้องการเปลี่ยนคำตอบเรื่องงานวิจัยหรือถอนความยินยอม ทักไลน์ {SHIFT_PAYMENT.lineId} ได้เลยค่ะ
        </p>
      </Page>
    );
  }

  return (
    <ParentView
      who={target.nickname || target.full_name}
      fullName={target.full_name}
      signerName={target.parent_name?.trim() || null}
      state={parentState(target)}
      research={target.parent_research_opt_in}
      // A permalink (parent-link.ts): its far-off expiry would only confuse, so the page names no date.
      linkUntil={null}
      formId={parentFormId(token)}
    />
  );
}
