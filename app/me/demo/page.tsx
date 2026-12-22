import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import s from "@/components/me/me.module.css";
import { MeView } from "@/components/me/MeView";
import { demoPagesAllowed } from "@/lib/hackathon/elemental/demo-gate";
import { ME_DEMO_CASES, meDemo } from "@/lib/me/demo";
import { meView } from "@/lib/me/programs";

export const metadata: Metadata = { title: "/me ตัวอย่าง | PassionSeed", robots: { index: false, follow: false } };

// The gate reads the server's environment, so it must be asked on every request, not at build time.
export const dynamic = "force-dynamic";

/** /me with made-up people, one per case (?case=mentor). Dev and previews only; reads no session and no database. */
export default async function MeDemoPage({ searchParams }: { searchParams: Promise<{ case?: string | string[] }> }) {
  if (!demoPagesAllowed()) notFound();
  const asked = (await searchParams).case;
  const { facts, now, plan } = meDemo(Array.isArray(asked) ? asked[0] : asked);
  return (
    <MeView view={meView(facts, now)} plan={plan} radars={[]} email="demo@example.com">
      <nav className={s.demo} aria-label="ตัวอย่างทุกแบบ">
        ข้อมูลตัวอย่าง ไม่ใช่คนจริง ดูแบบอื่น:
        <ul className={s.links}>
          {Object.entries(ME_DEMO_CASES).map(([key, { label }]) => (
            <li key={key}>
              <Link className={s.link} href={`/me/demo?case=${key}`}>
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </MeView>
  );
}
