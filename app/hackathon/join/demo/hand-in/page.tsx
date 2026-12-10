import { NoCertificateNotice } from "@/components/hackathon/elemental/research/NoCertificateNotice";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import type { ElementKey } from "@/components/hackathon/elemental/media";
import { HandInForm } from "@/components/hackathon/elemental/research/HandInForm";
import { BackLink, Muted, Page, outline } from "@/components/hackathon/elemental/research/ui";
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { HAND_IN_TH } from "@/lib/hackathon/elemental/research";
import { demoPagesAllowed } from "@/lib/hackathon/elemental/demo-gate";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Hand-in demo", robots: { index: false, follow: false } };

/**
 * The hand-in page with made-up data. Local dev and Vercel previews only.
 * ?waiting=1 shows it locked, waiting on two teammates. ?nocert=1 shows the
 * note for teammates whose parent hasn't said yes yet. ?element=none shows
 * the element picker a team with no element gets; the default is fire.
 */
export default async function HandInDemoPage({ searchParams }: { searchParams: Promise<{ waiting?: string; nocert?: string; element?: string }> }) {
  if (!demoPagesAllowed()) notFound();
  const { waiting, nocert, element } = await searchParams;
  const teamElement = element === "none" ? null : (ELEMENTAL.elements.find((e) => e.key === element)?.key ?? "fire");
  return (
    <Page eyebrow={`${ELEMENTAL.series} · ${ELEMENTAL.edition}`} title="ส่งผลงาน">
      <p className="text-[15px] leading-relaxed">ทีมละ 1 ชิ้น ใครในทีมส่งก็ได้ ส่งแล้วแก้ได้จนถึง {HAND_IN_TH} กรรมการตัดสินจากหน้านี้ และหลังสตาฟตรวจ ผลงานจะขึ้นแกลเลอรีของงาน (แสดงชื่อทีมและผลงาน ไม่แสดงชื่อคน)</p>
      {waiting === "1" ? (
        <section className="space-y-3 rounded-2xl p-4" style={outline}>
          <h2 className="text-lg font-semibold">ยังส่งไม่ได้ เหลืออีก 2 คนที่ยังทำขั้นก่อนเริ่มไม่ครบ</h2>
          <ul className="space-y-2 text-[15px]">
            <li><span className="font-semibold">ต้น</span>: ผู้ปกครองไม่ยินยอมให้เข้าร่วมงาน</li>
            <li><span className="font-semibold">ปราง</span>: ตอบคำถามก่อนเริ่ม</li>
          </ul>
          <Muted>ทุกคนทำได้ที่หน้าของตัวเอง ในหัวข้อ ก่อนเริ่ม</Muted>
        </section>
      ) : (
        <>
          {nocert === "1" && <NoCertificateNotice names={["ต้น", "ปราง"]} />}
          <HandInForm token="demo" existing={null} teamElement={teamElement as ElementKey | null} demo />
        </>
      )}
      <BackLink href="/hackathon/join/demo?state=paid&start=done">กลับไปหน้าของเรา</BackLink>
    </Page>
  );
}
