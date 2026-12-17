import type { Metadata } from "next";

import { DemoDayPhotos } from "@/components/hackathon/elemental/gallery/DemoDayPhotos";
import { GalleryGrid } from "@/components/hackathon/elemental/gallery/GalleryGrid";
import { GalleryEmpty } from "@/components/hackathon/elemental/gallery/GalleryEmpty";
import { GalleryHero, GalleryShell } from "@/components/hackathon/elemental/gallery/GalleryShell";
import { listGallery } from "@/lib/supabase/elemental-gallery";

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
      <GalleryHero count={entries.length} />
      <DemoDayPhotos />
      {entries.length === 0 ? (
        <GalleryEmpty />
      ) : (
        <GalleryGrid entries={entries} basePath="/hackathon/elemental/gallery" />
      )}
    </GalleryShell>
  );
}
