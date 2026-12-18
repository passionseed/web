import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { ReactNode } from "react";

import {
  videoEmbed,
  type GalleryEntry,
} from "@/lib/hackathon/elemental/gallery";
import { CONTACT_ANCHOR } from "@/lib/hackathon/elemental/gallery-contact";

import { ContactTeam } from "./ContactTeam";
import { ElementTag, teamLabel } from "./GalleryShell";

/** One project's page: the clip first, then what it solves and how, screenshots, a try-it link and a form to reach the team through staff. */
export function GalleryDetail({
  entry,
  backHref,
}: {
  entry: GalleryEntry;
  backHref: string;
}) {
  const hasEnglish = Boolean(
    entry.projectNameEn || entry.problemEn || entry.solutionEn
  );
  return (
    <div className="site-wrap">
      <article className="mx-auto max-w-[52rem] space-y-12 pt-6 sm:pt-10">
        <Link href={backHref} className="site-link text-[15px]">
          ← ผลงาน Elemental
        </Link>

        <header className="space-y-3">
          <ElementTag element={entry.element} withEnglish />
          <h1 className="site-display">{entry.projectName}</h1>
          {entry.projectNameEn && (
            <p
              className="site-muted font-kodchasan text-xl font-semibold"
              lang="en"
            >
              {entry.projectNameEn}
            </p>
          )}
          {entry.teamName && (
            <p className="site-muted text-[17px]">
              {teamLabel(entry.teamName)}
            </p>
          )}
        </header>

        <div className="-mx-5 overflow-hidden sm:mx-0 sm:rounded-[var(--site-radius)]">
          <Video url={entry.videoUrl} title={entry.projectName} />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {entry.prototypeUrl && (
            <a
              href={entry.prototypeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="site-button"
            >
              ลองใช้ผลงาน{" "}
              <ArrowUpRight className="h-5 w-5" aria-hidden="true" />
            </a>
          )}
          <a href={`#${CONTACT_ANCHOR}`} className="site-button-ghost">
            อยากคุยกับทีมนี้
          </a>
        </div>

        <div className="grid gap-10 sm:grid-cols-2">
          {entry.problemTh && (
            <Block title="ปัญหาที่แก้">{entry.problemTh}</Block>
          )}
          <Block title="วิธีแก้">{entry.solutionTh}</Block>
        </div>

        {entry.screenshotUrls.length > 0 && (
          <section className="space-y-4">
            <h2 className="font-kodchasan text-xl font-bold">ภาพหน้าจอ</h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {entry.screenshotUrls.map((src, i) => (
                <a
                  key={src}
                  href={src}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block overflow-hidden rounded-[6px]"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element -- a team's Backblaze upload, shown as is */}
                  <img
                    src={src}
                    alt={`ภาพหน้าจอ ${i + 1} ของ ${entry.projectName}`}
                    loading="lazy"
                    decoding="async"
                    className="block w-full"
                  />
                </a>
              ))}
            </div>
          </section>
        )}

        {hasEnglish && (
          <section
            lang="en"
            className="space-y-3 border-t pt-8"
            style={{ borderColor: "var(--site-hair)" }}
          >
            <h2 className="font-kodchasan text-xl font-bold">In English</h2>
            {entry.problemEn && (
              <p className="site-body whitespace-pre-line">{entry.problemEn}</p>
            )}
            {entry.solutionEn && (
              <p className="site-body site-muted whitespace-pre-line">
                {entry.solutionEn}
              </p>
            )}
          </section>
        )}

        <ContactTeam entryId={entry.id} />
      </article>
    </div>
  );
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="font-kodchasan text-xl font-bold">{title}</h2>
      <p className="site-body whitespace-pre-line">{children}</p>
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
      return (
        <video
          src={v.src}
          controls
          preload="metadata"
          playsInline
          className={frame}
          style={ground}
          aria-label={`คลิปของ ${title}`}
        />
      );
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
          className="flex aspect-video w-full items-center justify-center gap-2 text-[17px] font-semibold"
          style={{ ...ground, color: "var(--site-paper)" }}
        >
          ดูคลิป <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
        </a>
      );
  }
}
