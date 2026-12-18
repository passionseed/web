"use client";

import Link from "next/link";
import { Play } from "lucide-react";
import { useState } from "react";

import type { ElementKey } from "@/components/hackathon/elemental/media";
import { GALLERY_ELEMENTS, countByElement, filterByElement, type GalleryEntry } from "@/lib/hackathon/elemental/gallery";

import { ElementTag, elementTh, teamLabel } from "./GalleryShell";

/** The projects, filtered by element, as flat cards on the site's ink. */
export function GalleryGrid({ entries, basePath }: { entries: GalleryEntry[]; basePath: string }) {
  const [picked, setPicked] = useState<ElementKey | "all">("all");
  const counts = countByElement(entries);
  const shown = filterByElement(entries, picked);

  const chip = (key: ElementKey | "all", label: string, n: number) => {
    const on = picked === key;
    return (
      <button
        key={key}
        type="button"
        aria-pressed={on}
        onClick={() => setPicked(key)}
        className="inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-[15px] font-medium motion-safe:transition-colors"
        style={
          on
            ? { backgroundColor: "var(--site-paper)", color: "var(--site-ink)" }
            : { boxShadow: "inset 0 0 0 1px var(--site-hair)", color: "var(--site-paper)" }
        }
      >
        {label}
        <span style={{ opacity: 0.6 }}>{n}</span>
      </button>
    );
  };

  return (
    <div className="site-wrap space-y-6">
      {/* One swipeable row on phones, wrapping on wider screens. */}
      <div
        className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 [&>button]:shrink-0"
        role="group"
        aria-label="กรองตามธาตุ"
      >
        {chip("all", "ทั้งหมด", entries.length)}
        {GALLERY_ELEMENTS.map((k) => chip(k, elementTh(k) ?? k, counts[k]))}
      </div>

      {shown.length === 0 ? (
        <p className="site-muted py-8 text-[17px]">ธาตุนี้ยังไม่มีผลงานในแกลเลอรี</p>
      ) : (
        <ul className="grid grid-cols-1 items-start gap-x-5 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((e) => (
            <li key={e.id}>
              <Card entry={e} href={`${basePath}/${e.id}`} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Card({ entry, href }: { entry: GalleryEntry; href: string }) {
  return (
    <Link href={href} className="group block">
      {entry.coverImageUrl ? (
        <span className="relative block overflow-hidden rounded-[var(--site-radius)]" style={{ backgroundColor: "var(--site-ink-raised)" }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- a team's Backblaze upload, shown as is */}
          <img src={entry.coverImageUrl} alt="" loading="lazy" decoding="async" width={640} height={360} className="block aspect-video w-full object-cover" />
          <span
            className="absolute bottom-2 right-2 inline-flex h-8 w-8 items-center justify-center rounded-full"
            style={{ backgroundColor: "var(--site-ink)", color: "var(--site-paper)" }}
            aria-hidden="true"
          >
            <Play className="h-3.5 w-3.5" />
          </span>
        </span>
      ) : (
        <span className="block h-px" style={{ backgroundColor: "var(--site-hair)" }} aria-hidden="true" />
      )}
      <span className="mt-4 block">
        <ElementTag element={entry.element} />
        <span className="mt-1 block font-kodchasan text-xl font-bold leading-snug group-hover:underline group-hover:decoration-[var(--site-amber)] group-hover:decoration-2 group-hover:underline-offset-4">
          {entry.projectName}
        </span>
        {entry.teamName && <span className="site-muted mt-1 block text-[15px]">{teamLabel(entry.teamName)}</span>}
        {entry.problemTh && <span className="site-muted mt-2 line-clamp-2 block text-[15px] leading-relaxed">{entry.problemTh}</span>}
      </span>
    </Link>
  );
}
