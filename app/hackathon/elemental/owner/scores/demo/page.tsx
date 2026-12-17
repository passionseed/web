import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { OwnerFrame } from "@/components/hackathon/elemental/owner-kit/OwnerFrame";
import { JudgeDesk } from "@/components/hackathon/elemental/owner-kit/judge/JudgeDesk";
import { ELEMENT_MARKS } from "@/components/hackathon/elemental/owner-kit/scenes";
import { EL } from "@/components/hackathon/poster/elemental/brand";
import { demoPagesAllowed } from "@/lib/hackathon/elemental/demo-gate";
import type { JudgeTeam } from "@/lib/hackathon/elemental/final-score";
import { elementTh } from "@/lib/hackathon/elemental/owner-feed";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Judge desk demo", robots: { index: false, follow: false } };

/** Made-up teams, no real student or hand-in. */
const DEMO_TEAMS: JudgeTeam[] = [
  {
    id: "demo-1",
    label: "ทีมตัวอย่าง ก",
    element: "air",
    work: {
      title: "ผลงานตัวอย่าง: แจ้งเตือนฝุ่นหน้าโรงเรียน",
      clipUrl: "https://example.com/clip",
      description: "ข้อความตัวอย่างสำหรับทดลองหน้าให้คะแนน ไม่ใช่ผลงานจริง\nบรรทัดที่สองของคำอธิบาย\nบรรทัดที่สาม\nบรรทัดที่สี่ ยาวพอให้เห็นปุ่มอ่านทั้งหมด ข้อความตัวอย่างสำหรับทดลองหน้าให้คะแนน ไม่ใช่ผลงานจริง ข้อความตัวอย่างสำหรับทดลองหน้าให้คะแนน",
      prototypeUrl: "https://example.com/app",
    },
    mine: null,
  },
  {
    id: "demo-2",
    label: "ทีมตัวอย่าง ข",
    element: "air",
    work: { title: "ผลงานตัวอย่าง ข", clipUrl: "https://example.com/clip-b", description: "คำอธิบายสั้น ๆ ของผลงานตัวอย่าง", prototypeUrl: null },
    mine: { scores: { works: 8, evidence: 6, problem: 8, pitch: 10 }, comment: "", updatedAt: "2026-12-11T03:10:00.000Z" },
  },
  { id: "demo-3", label: "ทีมตัวอย่าง ค", element: "air", work: { title: null, clipUrl: null, description: null, prototypeUrl: null }, mine: null },
  {
    id: "demo-4",
    label: "ทีมตัวอย่าง ง",
    element: "air",
    work: { title: "ผลงานตัวอย่าง ง", clipUrl: "https://example.com/clip-d", description: "คำอธิบายสั้น ๆ", prototypeUrl: "https://example.com/d" },
    mine: null,
  },
];

/** The judge desk with made-up teams. Local dev and previews only; nothing is saved. ?locked=1 shows the locked state. */
export default async function JudgeDeskDemoPage({ searchParams }: { searchParams: Promise<{ locked?: string }> }) {
  if (!demoPagesAllowed()) notFound();
  const { locked } = await searchParams;
  const elements = Object.fromEntries(Object.entries(ELEMENT_MARKS).map(([k, v]) => [k, { th: elementTh(k as keyof typeof ELEMENT_MARKS), color: v.color }]));
  return (
    <OwnerFrame tag="กรรมการ" quiet>
      <h1 className="mt-8 text-[32px] leading-[1.15] sm:text-[40px]" style={{ fontWeight: 200 }}>
        ให้คะแนนผลงาน
      </h1>
      <p className="mt-3 max-w-[640px] text-[15px]" style={{ color: EL.flameLight }}>
        หน้าทดลอง ทีมและผลงานเป็นตัวอย่าง ไม่มีคะแนนไหนถูกบันทึกจริง
      </p>
      <JudgeDesk teams={DEMO_TEAMS} locked={locked === "1"} link={null} elements={elements} draftKey="demo" demo />
    </OwnerFrame>
  );
}
