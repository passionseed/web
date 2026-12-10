import { EL, EL_FONT } from "@/components/hackathon/poster/elemental/brand";

import { Eyebrow } from "@/components/hackathon/elemental/gallery/GalleryShell";

export function GalleryIntro({ count }: { count: number }) {
  return (
    <header className="space-y-3">
      <Eyebrow />
      <h1 className="text-4xl sm:text-6xl" style={{ fontFamily: EL_FONT.display, fontWeight: 200, lineHeight: 1.05 }}>
        ผลงานจาก Elemental Hackathon
      </h1>
      <p className="max-w-2xl text-[17px] leading-relaxed" style={{ color: EL.inkSoft }}>
        ผลงานของทีมที่แก้ปัญหาสิ่งแวดล้อมตามธาตุ น้ำ ดิน ลม ไฟ และอีเธอร์
        {count > 0 ? ` · ${count} ผลงาน` : ""}
      </p>
    </header>
  );
}
