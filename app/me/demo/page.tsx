import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import s from "@/components/me/me.module.css";
import { MeView } from "@/components/me/MeView";
import { demoPagesAllowed } from "@/lib/hackathon/elemental/demo-gate";
import { ME_DEMO_CASES, meDemo } from "@/lib/me/demo";

export const metadata: Metadata = { title: "/me ตัวอย่าง | PassionSeed", robots: { index: false, follow: false } };

// The gate reads the server's environment, so it must be asked on every request, not at build time.
export const dynamic = "force-dynamic";

const CASES = Object.entries(ME_DEMO_CASES);
const GROUPS = [
  { title: "แบบเต็ม ต้องมีฐานข้อมูลใหม่ก่อน", cases: CASES.filter(([, c]) => "loop" in c) },
  { title: "ใช้ข้อมูลที่มีวันนี้", cases: CASES.filter(([, c]) => !("loop" in c)) },
];

/** /me with made-up people, one per case (?case=mentor). Dev and previews only; reads no session and no database. */
export default async function MeDemoPage({ searchParams }: { searchParams: Promise<{ case?: string | string[] }> }) {
  if (!demoPagesAllowed()) notFound();
  const asked = (await searchParams).case;
  const { view, plan, radars } = meDemo(Array.isArray(asked) ? asked[0] : asked);
  return (
    <MeView view={view} plan={plan} radars={radars} email="demo@example.com">
      <nav id="demo-note" className={s.demo} aria-label="ตัวอย่างทุกแบบ">
        <p>ข้อมูลตัวอย่าง ไม่ใช่คนจริง บอร์ดกับห้อง Discord เปิดไม่ได้จากหน้านี้</p>
        {GROUPS.map((group) => (
          <div key={group.title}>
            <p className={s.label}>{group.title}</p>
            <ul className={s.links}>
              {group.cases.map(([key, { label }]) => (
                <li key={key}>
                  <Link className={s.link} href={`/me/demo?case=${key}`}>
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
    </MeView>
  );
}
