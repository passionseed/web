import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { DemoDayPhotos } from "@/components/hackathon/elemental/gallery/DemoDayPhotos";
import { GalleryGrid } from "@/components/hackathon/elemental/gallery/GalleryGrid";
import { GalleryEmpty } from "@/components/hackathon/elemental/gallery/GalleryEmpty";
import { GalleryHero, GalleryShell } from "@/components/hackathon/elemental/gallery/GalleryShell";
import { demoPagesAllowed } from "@/lib/hackathon/elemental/demo-gate";
import { DEMO_GALLERY } from "@/lib/hackathon/elemental/gallery-demo";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Gallery demo", robots: { index: false, follow: false } };

/** The gallery with made-up entries. Local dev and previews only. ?empty=1 shows the empty page. */
export default async function GalleryDemoPage({ searchParams }: { searchParams: Promise<{ empty?: string }> }) {
  if (!demoPagesAllowed()) notFound();
  const { empty } = await searchParams;
  const entries = empty === "1" ? [] : DEMO_GALLERY;
  return (
    <GalleryShell underNav>
      <GalleryHero count={entries.length} />
      <DemoDayPhotos />
      {entries.length === 0 ? (
        <GalleryEmpty />
      ) : (
        <GalleryGrid entries={entries} basePath="/hackathon/elemental/gallery/demo" />
      )}
    </GalleryShell>
  );
}
