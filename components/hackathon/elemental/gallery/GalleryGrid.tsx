"use client";

import Link from "next/link";
import { useState } from "react";

import type { ElementKey } from "@/components/hackathon/elemental/media";
import { HOME_WINNERS, winnerImage } from "@/lib/content/home-winners";
import { GALLERY_ELEMENTS, countByElement, filterByElement, galleryOrder, type GalleryEntry } from "@/lib/hackathon/elemental/gallery";

import { elementTh, teamLabel } from "./GalleryShell";

const WINNERS = new Map(HOME_WINNERS.map((w) => [w.id, w]));

/** Every project: winners first, then the ones with a picture as tiles, the rest as a plain list. */
export function GalleryGrid({ entries, basePath }: { entries: GalleryEntry[]; basePath: string }) {
  const [picked, setPicked] = useState<ElementKey | "all">("all");
  const counts = countByElement(entries);
  const shown = galleryOrder(filterByElement(entries, picked), [...WINNERS.keys()]);
  const tiles = shown.filter((e) => e.coverImageUrl || WINNERS.has(e.id));
  const rows = shown.filter((e) => !tiles.includes(e));
  const picture = (e: GalleryEntry) => {
    const winner = WINNERS.get(e.id);
    return winner ? winnerImage(winner) : `/hackathon/elemental/gallery/${e.id}/cover`;
  };

  const chip = (key: ElementKey | "all", label: string, n: number) => (
    <button key={key} type="button" aria-pressed={picked === key} onClick={() => setPicked(key)} className="site-chip">
      {label} <span className="gallery-chip-n">{n}</span>
    </button>
  );

  return (
    <div className="site-wrap pb-20">
      <div className="site-chips" role="group" aria-label="กรองตามธาตุ">
        {chip("all", "ทั้งหมด", entries.length)}
        {GALLERY_ELEMENTS.map((k) => chip(k, elementTh(k) ?? k, counts[k]))}
      </div>

      {shown.length === 0 && <p className="site-first-line">ธาตุนี้ยังไม่มีผลงานในแกลเลอรี</p>}

      {tiles.length > 0 && (
        <ul className="gallery-tiles">
          {tiles.map((e, i) => (
            <li key={e.id}>
              <Link href={`${basePath}/${e.id}`} prefetch={false} className="gallery-tile">
                {/* eslint-disable-next-line @next/next/no-img-element -- already sized WebP */}
                <img src={picture(e)} alt="" loading={i < 6 ? "eager" : "lazy"} decoding="async" />
                <ProjectName entry={e} />
              </Link>
            </li>
          ))}
        </ul>
      )}

      {rows.length > 0 && (
        <ul className="gallery-rows">
          {rows.map((e) => (
            <li key={e.id}>
              <Link href={`${basePath}/${e.id}`} prefetch={false} className="gallery-row">
                <ProjectName entry={e} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ProjectName({ entry }: { entry: GalleryEntry }) {
  const prize = WINNERS.get(entry.id)?.prize;
  return (
    <>
      <span className="gallery-name">{entry.projectName}</span>
      {prize ? (
        <span className="gallery-prize">{prize}</span>
      ) : (
        entry.teamName && <span className="gallery-team">{teamLabel(entry.teamName)}</span>
      )}
    </>
  );
}
