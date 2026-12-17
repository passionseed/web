import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { ReactNode } from "react";

import { EL, EL_GROUND } from "@/components/hackathon/poster/elemental/brand";
import { videoEmbed, type GalleryEntry } from "@/lib/hackathon/elemental/gallery";
import { CONTACT_ANCHOR } from "@/lib/hackathon/elemental/gallery-contact";

import { ContactTeam } from "./ContactTeam";
import { ElementTag, display, elementColor, mono, teamLabel } from "./GalleryShell";

/** One project's page in look A: the clip first, then what it solves and how, screenshots, a try-it link and a form to reach the team through staff. */
export function GalleryDetail({ entry, backHref }: { entry: GalleryEntry; backHref: string }) {
  const color = elementColor(entry.element);
  const hasEnglish = Boolean(entry.projectNameEn || entry.problemEn || entry.solutionEn);
  return (
    <article className="mx-auto max-w-4xl space-y-10 px-4 pb-20 pt-8 sm:px-8 sm:pt-12">
      <Link href={backHref} className="inline-flex min-h-11 items-center text-xs tracking-[0.15em] underline-offset-4 hover:underline" style={{ ...mono, color: EL_GROUND.secondary }}>
        ← [ GALLERY ]
      </Link>

      <header className="space-y-4">
        <ElementTag element={entry.element} />
        <h1 className="text-5xl leading-[1.05] sm:text-7xl" style={display}>
          {entry.projectName}
        </h1>
        {entry.projectNameEn && (
          <p className="text-2xl italic" style={{ ...display, color: EL_GROUND.secondary }} lang="en">
            {entry.projectNameEn}
          </p>
        )}
        {entry.teamName && (
          <p className="text-[15px]" style={{ color: EL_GROUND.secondary }}>
            {teamLabel(entry.teamName)}
          </p>
        )}
      </header>

      <div className="border p-1.5" style={{ borderColor: EL_GROUND.rule }}>
        <span className="block h-[3px]" style={{ backgroundColor: color }} aria-hidden="true" />
        <Video url={entry.videoUrl} title={entry.projectName} />
      </div>

      <div className="flex flex-wrap gap-3">
        {entry.prototypeUrl && (
          <a
            href={entry.prototypeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-14 items-center gap-3 px-7 text-lg font-semibold motion-safe:transition-transform motion-safe:hover:-translate-y-0.5"
            style={{ backgroundColor: EL.flameCore, color: EL_GROUND.bg }}
          >
            ลองใช้ผลงาน <ArrowUpRight className="h-5 w-5" aria-hidden="true" />
          </a>
        )}
        <a
          href={`#${CONTACT_ANCHOR}`}
          className="inline-flex min-h-14 items-center border px-7 text-lg font-semibold motion-safe:transition-transform motion-safe:hover:-translate-y-0.5"
          style={{ borderColor: EL_GROUND.outline }}
        >
          อยากคุยกับทีมนี้
        </a>
      </div>

      <div className="grid gap-10 sm:grid-cols-2">
        {entry.problemTh && (
          <Block tag="// ปัญหาที่แก้" color={color}>
            {entry.problemTh}
          </Block>
        )}
        <Block tag="// วิธีแก้" color={color}>
          {entry.solutionTh}
        </Block>
      </div>

      {entry.screenshotUrls.length > 0 && (
        <section className="space-y-4">
          <p className="text-xs tracking-[0.15em]" style={{ ...mono, color }}>
            // ภาพหน้าจอ
          </p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {entry.screenshotUrls.map((src, i) => (
              <a key={src} href={src} target="_blank" rel="noopener noreferrer" className="block border p-1" style={{ borderColor: EL_GROUND.ruleSoft }}>
                {/* eslint-disable-next-line @next/next/no-img-element -- a team's Backblaze upload, shown as is */}
                <img src={src} alt={`ภาพหน้าจอ ${i + 1} ของ ${entry.projectName}`} loading="lazy" className="w-full" />
              </a>
            ))}
          </div>
        </section>
      )}

      {hasEnglish && (
        <section lang="en" className="space-y-3 border p-6" style={{ borderColor: EL_GROUND.ruleSoft }}>
          <p className="text-xs tracking-[0.15em]" style={{ ...mono, color: EL_GROUND.fine }}>
            // IN ENGLISH
          </p>
          {entry.problemEn && <p className="whitespace-pre-line text-[15px] leading-relaxed">{entry.problemEn}</p>}
          {entry.solutionEn && (
            <p className="whitespace-pre-line text-[15px] leading-relaxed" style={{ color: EL_GROUND.secondary }}>
              {entry.solutionEn}
            </p>
          )}
        </section>
      )}

      <ContactTeam entryId={entry.id} />
    </article>
  );
}

function Block({ tag, color, children }: { tag: string; color: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <p className="text-xs tracking-[0.15em]" style={{ ...mono, color }}>
        {tag}
      </p>
      <p className="whitespace-pre-line text-[17px] leading-relaxed">{children}</p>
    </section>
  );
}

function Video({ url, title }: { url: string; title: string }) {
  const v = videoEmbed(url);
  if (!v) return null;
  const frame = "block aspect-video w-full";
  const ground = { backgroundColor: "#000" };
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
        <a
          href={v.src}
          target="_blank"
          rel="noopener noreferrer"
          className="flex aspect-video w-full items-center justify-center gap-2 text-sm tracking-[0.12em]"
          style={{ ...mono, ...ground, color: EL_GROUND.secondary }}
        >
          [ ดูคลิป ] <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
        </a>
      );
  }
}
