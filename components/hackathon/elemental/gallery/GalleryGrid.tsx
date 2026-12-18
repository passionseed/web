"use client";

import Link from "next/link";
import { Play } from "lucide-react";
import { useState } from "react";

import type { ElementKey } from "@/components/hackathon/elemental/media";
import { EL, EL_GROUND } from "@/components/hackathon/poster/elemental/brand";
import { GALLERY_ELEMENTS, countByElement, filterByElement, type GalleryEntry } from "@/lib/hackathon/elemental/gallery";

import { ElementTag, catalogueNo, display, elementColor, elementTh, mono, teamLabel } from "./GalleryShell";

/** Layout A with look A (Angpao, 2026-12-10): catalogue cards on the dark ground, filtered by element. */
export function GalleryGrid({ entries, basePath }: { entries: GalleryEntry[]; basePath: string }) {
  const [picked, setPicked] = useState<ElementKey | "all">("all");
  const counts = countByElement(entries);
  // Catalogue numbers follow the whole gallery, so a card keeps its number under any filter.
  const numbers = new Map(entries.map((e, i) => [e.id, catalogueNo(i)]));
  const shown = filterByElement(entries, picked);

  const chip = (key: ElementKey | "all", label: string, n: number) => {
    const on = picked === key;
    const color = key === "all" ? EL.flameCore : elementColor(key);
    return (
      <button
        key={key}
        type="button"
        aria-pressed={on}
        onClick={() => setPicked(key)}
        className="min-h-11 border px-3 py-2 text-sm tracking-[0.08em] motion-safe:transition-colors"
        style={{ ...mono, borderColor: on ? color : EL_GROUND.rule, color: on ? color : EL_GROUND.secondary, backgroundColor: on ? `${color}14` : "transparent" }}
      >
        [ {label} {n} ]
      </button>
    );
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 pb-20 sm:px-8">
      {/* One swipeable row on phones, wrapping on wider screens. */}
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 [&>button]:shrink-0" role="group" aria-label="กรองตามธาตุ">
        {chip("all", "ทั้งหมด", entries.length)}
        {GALLERY_ELEMENTS.map((k) => chip(k, elementTh(k) ?? k, counts[k]))}
      </div>

      {shown.length === 0 ? (
        <p className="border px-5 py-8 text-[15px]" style={{ borderColor: EL_GROUND.ruleSoft, color: EL_GROUND.secondary }}>
          ธาตุนี้ยังไม่มีผลงานในแกลเลอรี
        </p>
      ) : (
        <ul className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((e) => (
            <li key={e.id}>
              <Card entry={e} n={numbers.get(e.id) ?? ""} href={`${basePath}/${e.id}`} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Card({ entry, n, href }: { entry: GalleryEntry; n: string; href: string }) {
  const color = elementColor(entry.element);
  return (
    <Link
      href={href}
      className="group block border motion-safe:transition-colors"
      style={{ backgroundColor: "#141513", borderColor: EL_GROUND.ruleSoft }}
    >
      <span className="block h-[3px]" style={{ backgroundColor: color }} aria-hidden="true" />
      {entry.coverImageUrl && (
        <span className="relative block">
          {/* eslint-disable-next-line @next/next/no-img-element -- a team's Backblaze upload, shown as is */}
          <img src={entry.coverImageUrl} alt="" loading="lazy" className="aspect-video w-full object-cover opacity-90 group-hover:opacity-100" />
          <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 px-2 py-1 text-[11px]" style={{ ...mono, backgroundColor: `${EL_GROUND.bg}cc` }}>
            <Play className="h-3 w-3" aria-hidden="true" /> CLIP
          </span>
        </span>
      )}
      <span className="block p-5">
        <span className="flex items-start justify-between gap-3">
          <span className="text-5xl leading-none" style={{ ...display, color: EL_GROUND.number }}>
            {n}
          </span>
          <ElementTag element={entry.element} />
        </span>
        <span className={`block ${entry.coverImageUrl ? "mt-5" : "mt-14"} text-xl font-semibold leading-snug group-hover:underline group-hover:underline-offset-4`}>
          {entry.projectName}
        </span>
        {entry.teamName && (
          <span className="mt-1 block text-sm" style={{ color: EL_GROUND.secondary }}>
            {teamLabel(entry.teamName)}
          </span>
        )}
        {entry.problemTh && (
          <span className="mt-3 line-clamp-2 block text-[15px] leading-relaxed" style={{ color: EL_GROUND.fine }}>
            {entry.problemTh}
          </span>
        )}
        <span className="mt-4 block text-xs tracking-[0.12em] opacity-70 group-hover:opacity-100" style={{ ...mono, color }}>
          ดูผลงาน →
        </span>
      </span>
    </Link>
  );
}
