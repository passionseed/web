import Link from "next/link";
import { ArrowLeft, ArrowUpRight } from "lucide-react";

import { SiteAnswers } from "@/components/site/SiteAnswers";
import { videoEmbed, type GalleryEntry } from "@/lib/hackathon/elemental/gallery";
import { CONTACT_ANCHOR } from "@/lib/hackathon/elemental/gallery-contact";

import { ContactTeam } from "./ContactTeam";
import { elementTh, teamLabel } from "./GalleryShell";

/** One project's page: the clip first, then try it, what it solves and how, screenshots, and a form to reach the team through staff. */
export function GalleryDetail({ entry, backHref }: { entry: GalleryEntry; backHref: string }) {
  const english = [entry.problemEn, entry.solutionEn].filter(Boolean).join("\n\n");
  return (
    <article className="site-wrap gallery-project">
      <Link href={backHref} className="site-link">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> ผลงาน
      </Link>

      <h1 className="site-first-title gallery-project-title">{entry.projectName}</h1>
      <p className="site-muted">{[entry.teamName && teamLabel(entry.teamName), elementTh(entry.element)].filter(Boolean).join(" · ")}</p>

      <div className="gallery-clip">
        <Video url={entry.videoUrl} title={entry.projectName} />
      </div>

      <div className="mt-5 flex flex-col gap-3 sm:flex-row">
        {entry.prototypeUrl && (
          <a href={entry.prototypeUrl} target="_blank" rel="noopener noreferrer" className="site-button">
            ลองใช้ผลงาน <ArrowUpRight className="h-5 w-5" aria-hidden="true" />
          </a>
        )}
        <a href={`#${CONTACT_ANCHOR}`} className="site-button-ghost">
          อยากคุยกับทีมนี้
        </a>
      </div>

      {entry.screenshotUrls.length > 0 && (
        <div className="gallery-shots" role="group" aria-label="ภาพหน้าจอ" tabIndex={0}>
          {entry.screenshotUrls.map((src, i) => (
            <a key={src} href={src} target="_blank" rel="noopener noreferrer">
              {/* eslint-disable-next-line @next/next/no-img-element -- a team's Backblaze upload, shown as is */}
              <img src={src} alt={`ภาพหน้าจอ ${i + 1} ของ ${entry.projectName}`} loading="lazy" />
            </a>
          ))}
        </div>
      )}

      {entry.problemTh && <Block title="ปัญหาที่แก้">{entry.problemTh}</Block>}
      <Block title="วิธีแก้">{entry.solutionTh}</Block>

      {english && (
        <div lang="en" className="mt-8">
          <SiteAnswers rows={[{ q: entry.projectNameEn ? `In English: ${entry.projectNameEn}` : "In English", a: english }]} />
        </div>
      )}

      <ContactTeam entryId={entry.id} />
    </article>
  );
}

function Block({ title, children }: { title: string; children: string }) {
  return (
    <section className="gallery-section">
      <h2>{title}</h2>
      <p className="gallery-text">{children}</p>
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
          className="flex aspect-video w-full items-center justify-center gap-2 font-semibold"
          style={ground}
        >
          ดูคลิป <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
        </a>
      );
  }
}
