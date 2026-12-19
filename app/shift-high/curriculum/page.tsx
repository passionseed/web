import type { Metadata } from "next";

import { ShiftHighCurriculum } from "@/components/shift/high/curriculum/ShiftHighCurriculum";

export const metadata: Metadata = {
  title: "หลักสูตร SHIFT High ทั้งหมด | PassionSeed",
  description: "ทุกสถานี ทุกด่าน และทุกเลเวลของสกิลใน SHIFT High เปิดครบในหน้าเดียว",
  alternates: { canonical: "/shift-high/curriculum" },
};

export default function Page() {
  return <ShiftHighCurriculum />;
}
