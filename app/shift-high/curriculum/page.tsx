import type { Metadata } from "next";

import { ShiftHighCurriculum } from "@/components/shift/high/curriculum/ShiftHighCurriculum";
import { SiteChrome } from "@/components/site/SiteChrome";

export const metadata: Metadata = {
  title: "หลักสูตร SHIFT High ทั้งหมด | PassionSeed",
  description: "ทุกสถานี ทุกด่าน และทุกเลเวลของสกิลใน SHIFT High เปิดครบในหน้าเดียว",
  alternates: { canonical: "/shift-high/curriculum" },
};

export default function Page() {
  return (
    <SiteChrome src="shift-high" underNav>
      <ShiftHighCurriculum inSite />
    </SiteChrome>
  );
}
