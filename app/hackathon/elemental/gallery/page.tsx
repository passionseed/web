import type { Metadata } from "next";

import { GalleryGrid } from "@/components/hackathon/elemental/gallery/GalleryGrid";
import { GalleryShell } from "@/components/hackathon/elemental/gallery/GalleryShell";
import { listGallery } from "@/lib/supabase/elemental-gallery";

import { GalleryIntro } from "./intro";

// Reads approved hand-ins on every request, never at build time.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "ผลงาน | Elemental Hackathon",
  description: "ผลงานของทีมใน Elemental Hackathon: น้ำ ดิน ลม ไฟ และอีเธอร์",
};

/** The public gallery (Angpao, 2026-12-10): only hand-ins staff approved. */
export default async function ElementalGalleryPage() {
  const entries = await listGallery();
  return (
    <GalleryShell>
      <GalleryIntro count={entries.length} />
      {entries.length === 0 ? (
        <p className="text-[17px]">ผลงานจะขึ้นที่นี่หลังทีมงานตรวจ กลับมาดูอีกครั้งเร็ว ๆ นี้</p>
      ) : (
        <GalleryGrid entries={entries} basePath="/hackathon/elemental/gallery" />
      )}
    </GalleryShell>
  );
}
