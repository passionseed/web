import type { Metadata } from "next";
import { cookies } from "next/headers";

import { COPY } from "@/components/hackathon/elemental/demo-day-rsvp/copy";
import { InfoCard } from "@/components/hackathon/elemental/demo-day-rsvp/InfoCard";
import { Muted, Page } from "@/components/hackathon/elemental/research/ui";
import { ddParentFormId, ddParentTokenFrom } from "@/lib/hackathon/elemental/demo-day-parent-session";
import { findByParentToken } from "@/lib/supabase/elemental-demo-day-rsvp";

import { ParentLinkSign } from "./ParentLinkSign";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "ความยินยอมของผู้ปกครอง | Demo Day Elemental Hackathon",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

/**
 * A parent reads and signs the Demo Day consent from the link the student
 * shared. No account. Shows the student's name and team, the day's facts and the
 * consent, and nothing else from the student's form.
 */
export default async function DemoDayParentPage() {
  const token = ddParentTokenFrom((await cookies()).getAll());
  if (!token) {
    return (
      <Page eyebrow={COPY.eyebrow} title="เปิดลิงก์อีกครั้งนะคะ">
        <p>หน้านี้เปิดค้างไว้นานเกินไป หรือยังไม่ได้เปิดจากลิงก์ที่นักเรียนส่งมาค่ะ เปิดลิงก์นั้นอีกครั้งนะคะ</p>
      </Page>
    );
  }
  const found = await findByParentToken(token);
  if (!found) {
    return (
      <Page eyebrow={COPY.eyebrow} title="ลิงก์นี้ใช้ไม่ได้แล้ว">
        <p>ขอลิงก์ใหม่จากนักเรียนได้เลยค่ะ</p>
      </Page>
    );
  }
  const { student, rsvp } = found;
  const name = student.fullName || student.nickname || "";
  return (
    <Page eyebrow={`${COPY.eyebrow} · ${student.teamName}`} title={COPY.parentTitle}>
      <InfoCard />
      {!rsvp?.attending ? (
        <Muted>{COPY.notAttending}</Muted>
      ) : (
        <>
          {rsvp.parent_signed_at && <Muted>{COPY.signedBy(rsvp.parent_name ?? "", new Date(rsvp.parent_signed_at).toLocaleString("th-TH", { timeZone: "Asia/Bangkok" }))}</Muted>}
          <ParentLinkSign formId={ddParentFormId(token)} studentName={name} teamName={student.teamName} />
        </>
      )}
    </Page>
  );
}
