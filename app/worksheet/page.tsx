import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { SiteChrome } from "@/components/site/SiteChrome";
import { AUDIENCE_SEGMENTS, getWorksheetForSegment, worksheetPath } from "@/lib/work/audience-segments";

export const metadata: Metadata = {
  title: "ใบงานฟรี",
  description:
    "ใบงาน 5 ใบสำหรับนักเรียน ม.ปลาย ตรวจน้ำหนักพอร์ต หาโปรเจกต์แรก บันทึกการทำงาน เลือกคณะ และคุยกับที่บ้าน ใช้ฟรี ไม่ต้องลงทะเบียน",
};

/** The list of free worksheets. Each sheet itself stays white paper, because people print it. */
export default function WorksheetIndexPage() {
  return (
    <SiteChrome src="worksheet">
      <main className="site-wrap py-12 sm:py-16" style={{ maxWidth: 840 }}>
        <h1 className="site-first-title">เลือกใบที่ตรงกับที่น้องยืนอยู่ตอนนี้</h1>
        <p className="site-first-line">ทุกใบใช้เวลาไม่เกิน 30 นาที ไม่ต้องลงทะเบียน</p>

        <ul className="mt-10 border-t" style={{ borderColor: "var(--site-hair)" }}>
          {AUDIENCE_SEGMENTS.map((segment) => {
            const worksheet = getWorksheetForSegment(segment.id);
            if (!worksheet) return null;

            return (
              <li key={segment.id} className="border-b" style={{ borderColor: "var(--site-hair)" }}>
                <Link
                  href={worksheetPath(worksheet.slug)}
                  className="group flex items-center justify-between gap-6 py-6 transition-opacity active:opacity-70"
                >
                  <span className="min-w-0">
                    <span className="block text-xl font-semibold leading-snug">{worksheet.thaiTitle}</span>
                    <span className="mt-1.5 block text-base leading-relaxed" style={{ color: "var(--site-secondary)" }}>
                      {worksheet.promise}
                    </span>
                    <span className="mt-1.5 block text-sm" style={{ color: "var(--site-muted)" }}>
                      {worksheet.timeBox} · {worksheet.prompts.length} ข้อ · {segment.grade}
                    </span>
                  </span>
                  <ArrowRight
                    className="h-5 w-5 shrink-0 transition-transform duration-300 group-hover:translate-x-1 motion-reduce:transition-none"
                    aria-hidden="true"
                  />
                </Link>
              </li>
            );
          })}
        </ul>
      </main>
    </SiteChrome>
  );
}
