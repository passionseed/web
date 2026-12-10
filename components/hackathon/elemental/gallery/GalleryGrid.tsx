"use client";

import Link from "next/link";
import { useState } from "react";

import type { ElementKey } from "@/components/hackathon/elemental/media";
import { EL, EL_FONT } from "@/components/hackathon/poster/elemental/brand";
import { ELEMENT_EMOJI } from "@/lib/hackathon/elemental/boards-overview";
import { GALLERY_ELEMENTS, countByElement, filterByElement, type GalleryEntry } from "@/lib/hackathon/elemental/gallery";

import { ElementTag, elementColor, elementTh, teamLabel } from "./GalleryShell";

/** Layout A (Angpao, 2026-12-10): a grid of cards with an element filter. */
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
        className="min-h-11 rounded-full px-4 py-2 text-base font-semibold"
        style={on ? { backgroundColor: EL.ink, color: EL.cream } : { boxShadow: `inset 0 0 0 1px ${EL.ink}33` }}
      >
        {label} <span className="font-normal opacity-70">{n}</span>
      </button>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2" aria-label="กรองตามธาตุ">
        {chip("all", "ทั้งหมด", entries.length)}
        {GALLERY_ELEMENTS.map((k) => chip(k, `${ELEMENT_EMOJI[k]} ${elementTh(k)}`, counts[k]))}
      </div>

      {shown.length === 0 ? (
        <p className="text-[15px]" style={{ color: EL.inkSoft }}>
          ธาตุนี้ยังไม่มีผลงานในแกลเลอรี
        </p>
      ) : (
        <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((e) => (
            <li key={e.id}>
              <Link
                href={`${basePath}/${e.id}`}
                className="group block overflow-hidden rounded-2xl motion-safe:transition-transform motion-safe:hover:-translate-y-0.5"
                style={{ backgroundColor: "#ffffffb3", boxShadow: `inset 0 0 0 1px ${EL.ink}1f` }}
              >
                <Cover entry={e} />
                <div className="space-y-2 p-4">
                  <ElementTag element={e.element} />
                  <h2 className="text-xl font-semibold leading-snug group-hover:underline group-hover:underline-offset-4">{e.projectName}</h2>
                  {e.teamName && (
                    <p className="text-sm" style={{ color: EL.inkSoft }}>
                      {teamLabel(e.teamName)}
                    </p>
                  )}
                  {e.problemTh && <p className="line-clamp-2 text-[15px]">{e.problemTh}</p>}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** The cover, or an element-coloured panel with the project's name when there is none. */
function Cover({ entry }: { entry: GalleryEntry }) {
  if (entry.coverImageUrl) {
    // eslint-disable-next-line @next/next/no-img-element -- a team's Backblaze upload, shown as is
    return <img src={entry.coverImageUrl} alt="" loading="lazy" className="aspect-video w-full object-cover" />;
  }
  const color = elementColor(entry.element);
  return (
    <div
      aria-hidden="true"
      className="flex aspect-video w-full items-end p-4"
      style={{ backgroundColor: `${color}40`, color: EL.ink, boxShadow: `inset 0 -6px 0 ${color}` }}
    >
      <span className="line-clamp-2 text-2xl leading-tight" style={{ fontFamily: EL_FONT.display, fontWeight: 300 }}>
        {entry.element && ELEMENT_EMOJI[entry.element]} {entry.projectName}
      </span>
    </div>
  );
}
