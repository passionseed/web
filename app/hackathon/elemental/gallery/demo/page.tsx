import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { GalleryGrid } from "@/components/hackathon/elemental/gallery/GalleryGrid";
import { GalleryShell } from "@/components/hackathon/elemental/gallery/GalleryShell";
import { demoPagesAllowed } from "@/lib/hackathon/elemental/demo-gate";
import { DEMO_GALLERY } from "@/lib/hackathon/elemental/gallery-demo";

import { GalleryIntro } from "../intro";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Gallery demo", robots: { index: false, follow: false } };

/** The gallery with made-up entries. Local dev and previews only. ?empty=1 shows the empty page. */
export default async function GalleryDemoPage({ searchParams }: { searchParams: Promise<{ empty?: string }> }) {
  if (!demoPagesAllowed()) notFound();
  const { empty } = await searchParams;
  const entries = empty === "1" ? [] : DEMO_GALLERY;
  return (
    <GalleryShell>
      <GalleryIntro count={entries.length} />
      {entries.length === 0 ? (
        <p className="text-[17px]">ผลงานจะขึ้นที่นี่หลังทีมงานตรวจ กลับมาดูอีกครั้งเร็ว ๆ นี้</p>
      ) : (
        <GalleryGrid entries={entries} basePath="/hackathon/elemental/gallery/demo" />
      )}
    </GalleryShell>
  );
}
