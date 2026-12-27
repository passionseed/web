import type { Metadata } from "next";
import Link from "next/link";
import { ArrowDown } from "lucide-react";

import { AlumniCalendar } from "@/components/shift/alumni/AlumniCalendar";
import { AlumniShowcase } from "@/components/shift/alumni/AlumniShowcase";
import { MetaPixel } from "@/components/shift/MetaPixel";
import { ShiftPageView } from "@/components/shift/ShiftPageView";
import { ShiftPhoto, ShiftRows, ShiftSection } from "@/components/shift/ShiftSub";
import styles from "@/components/shift/shiftSub.module.css";
import { SiteChrome } from "@/components/site/SiteChrome";
import { ALUMNI_PAGE_URL, alumniCalendar } from "@/lib/content/shift-alumni";
import { AFTERSHIFT_SUPPORT } from "@/lib/content/aftershift";
import { bangkokToday } from "@/lib/content/shift-cohort";
import { islandSeasonLine } from "@/lib/content/shift-island";
import { currentShiftAdmin } from "@/lib/shift/admin";
import { loadAlumniCalendar } from "@/lib/supabase/shift-alumni-calendar";
import { countAlumniRsvps, listAlumniRsvps, type AlumniRsvp } from "@/lib/supabase/shift-alumni-rsvps";

/**
 * /shift/alumni: the weekly SHIFT alumni session, online on Discord.
 * Public, so parents and new students can see the community keeps going
 * after day 7. The Discord link itself stays in each round's group.
 */

export const metadata: Metadata = {
  title: "SHIFT High | สร้างโปรเจกต์ต่อหลังจบ SHIFT",
  description:
    "SHIFT High ช่วยให้เราทำโปรเจกต์ต่อหลังจบ SHIFT พาไปให้คนลองใช้ หาผู้ใช้จริงเพิ่ม และปั้นต่อจนพร้อมใช้งานจริง",
  alternates: { canonical: "/shift/alumni" },
  openGraph: {
    title: "SHIFT High | สร้างโปรเจกต์ต่อหลังจบ SHIFT",
    description: "SHIFT High: ให้คนลองใช้ หาผู้ใช้จริงเพิ่ม ปั้นต่อจนพร้อมใช้งานจริง",
    url: ALUMNI_PAGE_URL,
    type: "website",
  },
};

/** Reads the admin's session cookie, so it renders per request. */
export const dynamic = "force-dynamic";

/** Admins only: names never reach a public render. */
async function rsvpNamesByDate(dates: string[]) {
  const byDate: Record<string, Pick<AlumniRsvp, "nickname" | "cohort">[]> = {};
  try {
    for (const { session_date, nickname, cohort } of await listAlumniRsvps(dates)) {
      (byDate[session_date] ??= []).push({ nickname, cohort });
    }
  } catch {
    // Table missing: show none.
  }
  return byDate;
}

export default async function ShiftAlumniPage() {
  const [{ doc, updatedAt }, admin] = await Promise.all([loadAlumniCalendar(), currentShiftAdmin()]);
  const today = bangkokToday();
  const { upcoming } = alumniCalendar(doc, today);
  const upcomingDates = upcoming.map((s) => s.date);
  const [rsvpCounts, rsvpNames] = await Promise.all([
    countAlumniRsvps(upcomingDates),
    admin ? rsvpNamesByDate(upcomingDates) : undefined,
  ]);

  return (
    <SiteChrome src="shift-alumni" stars underNav>
      <div className={styles.page} lang="th">
        <ShiftPageView pagePath="/shift/alumni" />
        <MetaPixel pagePath="/shift/alumni" />

        <main className="site-wrap">
          <div className="site-first">
            <ShiftPhoto id="06" />
            <div className="site-first-copy">
              <h1 className={`site-first-title ${styles.long}`}>
                <span className="sr-only">SHIFT High: </span>
                พาโปรเจ&#8288;กต์ออกไป
                <br />
                เจอผู้ใช้จริง
              </h1>
              <p className="site-first-line">SHIFT High คอมมูนิตี้สำหรับคนที่จบ SHIFT</p>
              <div className={styles.actions}>
                <a href="#calendar" className="site-button w-full sm:w-auto">
                  <span>ดูตารางนัด</span>
                  <ArrowDown size={18} aria-hidden="true" />
                </a>
              </div>
            </div>
          </div>

          <div id="calendar" className={styles.section}>
            <AlumniCalendar
              initial={doc}
              updatedAt={updatedAt}
              canEdit={admin !== null}
              today={today}
              rsvpCounts={rsvpCounts}
              rsvpNames={rsvpNames}
            />
          </div>

          <ShiftSection id="aftershift" title="SHIFT High ช่วยอะไรเราได้บ้าง">
            <ShiftRows rows={AFTERSHIFT_SUPPORT.map((item) => ({ title: item.title, body: item.detail }))} />
          </ShiftSection>

          <AlumniShowcase />

          {/* The season line changes by itself, so the island is never sold as open once it has ended. */}
          <ShiftSection id="island" title="SHIFT High Island">
            <p className="leading-relaxed">{islandSeasonLine()}</p>
            <p className="mt-2 flex flex-wrap gap-x-6">
              <Link href="/shift/island" className="site-link">เข้าเกาะ SHIFT High Island</Link>
              <Link href="/shift" className="site-link">ยังไม่เคยลง SHIFT? ดูทุกรุ่น</Link>
            </p>
            <p className={`${styles.quiet} text-sm`}>เข้าเกาะด้วยบัญชี Discord ที่ใช้ในกลุ่ม SHIFT</p>
          </ShiftSection>
        </main>
      </div>
    </SiteChrome>
  );
}
