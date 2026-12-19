import type { Metadata } from "next";

import { CheckForm } from "@/components/request-for-winners/toolkit/CheckForm";
import { ToolkitShell } from "@/components/request-for-winners/toolkit/ToolkitShell";
import styles from "@/components/request-for-winners/toolkit/toolkit.module.css";
import { SiteChrome } from "@/components/site/SiteChrome";

const TITLE = "เช็กโปรเจกต์ 6 ด้าน | Shift[High]";
const DESCRIPTION = "เช็กว่าโปรเจกต์ของทีมพร้อมใช้งานจริงแค่ไหน ใน 6 ด้าน แล้วรู้ว่าต้องเริ่มทำอะไรก่อน ฟรี";

/** The free 6-point check (Big, 2026-12-18: "free check and kit 1"). */
export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: "/shift-high/check" },
  openGraph: { type: "website", siteName: "PassionSeed", locale: "th_TH", title: TITLE, description: DESCRIPTION, url: "/shift-high/check" },
};

export default function Page() {
  return (
    <SiteChrome src="shift-high">
      <ToolkitShell>
        <header>
          <h1 className={styles.title}>เช็กโปรเจกต์ 6 ด้าน</h1>
          {/* [TH-REVIEW] */}
          <p className={styles.lead}>ตอบจากสิ่งที่ทีมทำไปแล้ว ไม่ใช่สิ่งที่วางแผนไว้ ใช้เวลาไม่ถึง 10 นาที ไม่ต้องกรอกชื่อ และไม่มีการเก็บคำตอบ</p>
        </header>
        <CheckForm />
      </ToolkitShell>
    </SiteChrome>
  );
}
