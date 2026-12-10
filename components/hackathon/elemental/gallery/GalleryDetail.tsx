import Link from "next/link";
import { ExternalLink } from "lucide-react";

import { EL, EL_FONT } from "@/components/hackathon/poster/elemental/brand";
import { videoEmbed, type GalleryEntry } from "@/lib/hackathon/elemental/gallery";

import { ElementTag, teamLabel } from "./GalleryShell";

/** One project's page: the clip, what it solves and how, screenshots and a try-it link. */
export function GalleryDetail({ entry, backHref }: { entry: GalleryEntry; backHref: string }) {
  const hasEnglish = Boolean(entry.projectNameEn || entry.problemEn || entry.solutionEn);
  return (
    <article className="mx-auto max-w-3xl space-y-8">
      <Link href={backHref} className="inline-flex min-h-11 items-center text-[15px] font-semibold underline underline-offset-4">
        ← ผลงานทั้งหมด
      </Link>

      <header className="space-y-3">
        <ElementTag element={entry.element} />
        <h1 className="text-4xl sm:text-5xl" style={{ fontFamily: EL_FONT.display, fontWeight: 200, lineHeight: 1.1 }}>
          {entry.projectName}
        </h1>
        {entry.teamName && (
          <p className="text-[15px]" style={{ color: EL.inkSoft }}>
            {teamLabel(entry.teamName)}
          </p>
        )}
      </header>

      <Video url={entry.videoUrl} title={entry.projectName} />

      {entry.prototypeUrl && (
        <a
          href={entry.prototypeUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-12 items-center gap-2 rounded-full px-6 py-3 text-base font-semibold"
          style={{ backgroundColor: EL.flame, color: EL.flameWhite }}
        >
          ลองใช้ผลงาน <ExternalLink className="h-4 w-4" aria-hidden="true" />
        </a>
      )}

      {entry.problemTh && (
        <section className="space-y-2">
          <h2 className="text-xl font-semibold">ปัญหาที่แก้</h2>
          <p className="whitespace-pre-line text-[17px] leading-relaxed">{entry.problemTh}</p>
        </section>
      )}

      <section className="space-y-2">
        <h2 className="text-xl font-semibold">ผลงานแก้ปัญหาอย่างไร</h2>
        <p className="whitespace-pre-line text-[17px] leading-relaxed">{entry.solutionTh}</p>
      </section>

      {entry.screenshotUrls.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-xl font-semibold">ภาพหน้าจอ</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {entry.screenshotUrls.map((src, i) => (
              <a key={src} href={src} target="_blank" rel="noopener noreferrer">
                {/* eslint-disable-next-line @next/next/no-img-element -- a team's Backblaze upload, shown as is */}
                <img src={src} alt={`ภาพหน้าจอ ${i + 1} ของ ${entry.projectName}`} loading="lazy" className="w-full rounded-xl" />
              </a>
            ))}
          </div>
        </section>
      )}

      {hasEnglish && (
        <section lang="en" className="space-y-3 rounded-2xl p-5" style={{ boxShadow: `inset 0 0 0 1px ${EL.ink}1f` }}>
          <h2 className="text-xl font-semibold">In English</h2>
          {entry.projectNameEn && <p className="text-lg font-semibold">{entry.projectNameEn}</p>}
          {entry.problemEn && <p className="whitespace-pre-line text-[15px] leading-relaxed">{entry.problemEn}</p>}
          {entry.solutionEn && <p className="whitespace-pre-line text-[15px] leading-relaxed">{entry.solutionEn}</p>}
        </section>
      )}
    </article>
  );
}

function Video({ url, title }: { url: string; title: string }) {
  const v = videoEmbed(url);
  if (!v) return null;
  const frame = "aspect-video w-full rounded-2xl";
  const ground = { backgroundColor: EL.ink };
  switch (v.kind) {
    case "file":
      return <video src={v.src} controls preload="metadata" playsInline className={frame} style={ground} aria-label={`คลิปของ ${title}`} />;
    case "youtube":
    case "drive":
      return (
        <iframe
          src={v.src}
          title={`คลิปของ ${title}`}
          className={frame}
          style={ground}
          loading="lazy"
          allow="encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
        />
      );
    case "link":
      return (
        <a href={v.src} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 font-semibold underline underline-offset-4">
          ดูคลิป <ExternalLink className="h-4 w-4" aria-hidden="true" />
        </a>
      );
  }
}
