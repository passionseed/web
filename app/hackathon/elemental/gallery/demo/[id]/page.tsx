import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { GalleryDetail } from "@/components/hackathon/elemental/gallery/GalleryDetail";
import { GalleryShell } from "@/components/hackathon/elemental/gallery/GalleryShell";
import { demoPagesAllowed } from "@/lib/hackathon/elemental/demo-gate";
import { DEMO_GALLERY } from "@/lib/hackathon/elemental/gallery-demo";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Gallery entry demo", robots: { index: false, follow: false } };

export default async function GalleryEntryDemoPage({ params }: { params: Promise<{ id: string }> }) {
  if (!demoPagesAllowed()) notFound();
  const { id } = await params;
  const entry = DEMO_GALLERY.find((e) => e.id === id);
  if (!entry) notFound();
  return (
    <GalleryShell>
      <GalleryDetail entry={entry} backHref="/hackathon/elemental/gallery/demo" />
    </GalleryShell>
  );
}
