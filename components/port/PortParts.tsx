import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { ReactNode } from "react";

import { BackLink } from "@/components/site/BackLink";
import { SiteChrome } from "@/components/site/SiteChrome";
import styles from "@/components/site/reading.module.css";

/**
 * Shared pieces for the /port portfolio guides: a quiet reading page in the
 * site look, and the SHIFT call to action every guide ends with.
 * Plain server-rendered text on purpose: crawlers and AI answer engines read
 * the HTML, not the motion.
 */

export function PortShell({
  back,
  children,
}: {
  back?: { href: string; label: string };
  children: ReactNode;
}) {
  return (
    <SiteChrome src="port" stars>
      <div className={styles.page} lang="th">
        {back && <BackLink href={back.href}>{back.label}</BackLink>}
        {children}
      </div>
    </SiteChrome>
  );
}

export function PortShiftCta() {
  return (
    <aside className={styles.section}>
      <h2 className={styles.h2}>อยากลองทำโปรเจกต์ 7 วันไปพร้อมกับคนอื่น</h2>
      <p className={styles.text}>
        SHIFT คือ 7 วัน ปั้น 1 โปรเจกต์จริง สร้างของที่คนนอกได้ลองใช้ พร้อมบันทึกจุดพังและสิ่งที่แก้
        และพอร์ต 1 หน้าสำหรับ TCAS 1 ออนไลน์ทาง Discord สร้างคนเดียวหรือชวนเพื่อนมาด้วยก็ได้
      </p>
      <div className={styles.actions}>
        <Link href="/shift" className="site-button">
          ดู SHIFT ทุกรุ่น
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
    </aside>
  );
}

export function JsonLd({ data }: { data: object }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}
