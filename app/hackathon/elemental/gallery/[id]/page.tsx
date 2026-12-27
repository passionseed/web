import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { GalleryDetail } from "@/components/hackathon/elemental/gallery/GalleryDetail";
import { GalleryShell } from "@/components/hackathon/elemental/gallery/GalleryShell";
import { getGalleryEntry } from "@/lib/supabase/elemental-gallery";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const entry = await getGalleryEntry(id);
  if (!entry) return { title: "ไม่พบผลงาน | Elemental Hackathon", robots: { index: false } };
  return {
    title: `${entry.projectName} | Elemental Hackathon`,
    description: entry.problemTh ?? undefined,
    openGraph: entry.coverImageUrl ? { images: [entry.coverImageUrl] } : undefined,
  };
}

/** One approved project. An unapproved or unknown id is a 404, never a peek. */
export default async function ElementalGalleryEntryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const entry = await getGalleryEntry(id);
  if (!entry) notFound();
  return (
    <GalleryShell>
      <GalleryDetail entry={entry} backHref="/hackathon/elemental/gallery" />
    </GalleryShell>
  );
}
