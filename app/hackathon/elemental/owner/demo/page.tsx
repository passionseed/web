import type { Metadata } from "next";

import { OwnerFrame } from "@/components/hackathon/elemental/owner-kit/OwnerFrame";
import { OwnerTeams } from "@/components/hackathon/elemental/owner-kit/OwnerTeams";
import { ElementMark } from "@/components/hackathon/elemental/owner-kit/PixelArt";
import { ELEMENT_MARKS } from "@/components/hackathon/elemental/owner-kit/scenes";
import { EL } from "@/components/hackathon/poster/elemental/brand";
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { feedOpensAt } from "@/lib/hackathon/elemental/owner-feed";
import { DEMO_NOW, DEMO_ORG_NAME, demoOwnerFeed } from "@/lib/hackathon/elemental/owner-feed-demo";

export const metadata: Metadata = {
  title: `${ELEMENTAL.edition} Hackathon: ตัวอย่างหน้าทีมของเจ้าของโจทย์`,
  robots: { index: false, follow: false },
};

/**
 * The owner home's "Your teams" with made-up teams (owner-feed-demo.ts), as
 * an owner of Water sees it on Tue 8 Dec 09:00. For reviewing the layout on a
 * preview without a login or real data.
 */
export default function OwnerTeamsDemoPage() {
  const element = "water" as const;
  return (
    <OwnerFrame tag="ตัวอย่าง">
      <p className="mt-6 px-4 py-3 text-[16px]" style={{ border: `1px solid ${EL.toxicCyan}`, color: EL.toxicCyan, fontWeight: 400 }} role="note">
        ข้อมูลตัวอย่าง ไม่ใช่ทีมจริง
      </p>
      <div className="mt-8 flex items-center gap-4">
        <ElementMark element={element} size={40} />
        <div className="min-w-0">
          <h1 className="text-[34px] leading-[1.2] sm:text-[48px]" style={{ fontWeight: 200 }}>
            {DEMO_ORG_NAME}
          </h1>
          <p className="mt-1 text-[17px] leading-[1.5]" style={{ fontWeight: 300, color: EL.creamSoft }}>
            เจ้าของโจทย์ธาตุน้ำ <span style={{ fontStyle: "italic" }}>{ELEMENTAL.edition}</span> Hackathon
          </p>
        </div>
      </div>
      <OwnerTeams element={element} feed={demoOwnerFeed(element)} now={DEMO_NOW} opensAt={feedOpensAt()} accent={ELEMENT_MARKS[element].color} />
    </OwnerFrame>
  );
}
