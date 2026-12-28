import type { Metadata } from "next";

import { ShiftHighCurriculum } from "@/components/shift/high/curriculum/ShiftHighCurriculum";
import { SiteChrome } from "@/components/site/SiteChrome";

export const metadata: Metadata = {
  title: "หลักสูตร SHIFT High ทั้งหมด | PassionSeed",
  description: "SHIFT High เรียนเป็นรอบ: ไปหาคนจริง ลองของ แล้วเลือกคำถามต่อไป 7 ดาว 9 ทักษะ และตารางถึง Demo Day ในหน้าเดียว",
  alternates: { canonical: "/shift-high/curriculum" },
};

export default function Page() {
  return (
    <SiteChrome src="shift-high" underNav>
      <ShiftHighCurriculum inSite />
    </SiteChrome>
  );
}
