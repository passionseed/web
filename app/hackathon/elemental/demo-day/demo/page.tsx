import type { Metadata } from "next";

import { COPY } from "@/components/hackathon/elemental/demo-day-rsvp/copy";
import { Muted, Page } from "@/components/hackathon/elemental/research/ui";

import { DemoForm } from "./DemoForm";

export const metadata: Metadata = { title: "Demo Day (ตัวอย่าง) | Elemental Hackathon", robots: { index: false, follow: false } };

/** A look at the student's Demo Day form with made-up data. Nothing is saved. */
export default function DemoDayRsvpDemoPage() {
  return (
    <Page eyebrow={`${COPY.eyebrow} · ตัวอย่าง`} title={COPY.title}>
      <Muted>หน้าตัวอย่างสำหรับทีมงาน ข้อมูลในหน้านี้ไม่ถูกบันทึกค่ะ</Muted>
      <DemoForm />
    </Page>
  );
}
