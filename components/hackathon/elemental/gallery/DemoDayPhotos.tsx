import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { formatThaiDate } from "@/lib/content/shift-cohort";

import { DEMO_DAY_PHOTOS, demoDayPhotoUrl } from "./demo-day-photos";

/** "ส. 12 ธ.ค. 2569 · ตึก CSII จุฬาฯ", from facts.ts. */
function demoDayLine(): string {
  const { date, venueTh } = ELEMENTAL.demoDay;
  return `${formatThaiDate(date)} ${Number(date.slice(0, 4)) + 543} · ${venueTh}`;
}

/** One swipeable row of Demo Day photos between the gallery's title and its projects. */
export function DemoDayPhotos() {
  return (
    <section aria-labelledby="demo-day-photos" className="pb-12 sm:pb-16">
      <div className="site-wrap flex flex-wrap items-baseline gap-x-4 gap-y-1 pb-4">
        <h2 id="demo-day-photos" className="site-h2">
          Demo Day
        </h2>
        <p className="site-muted text-[15px]">{demoDayLine()}</p>
      </div>
      {/* Focusable so the row also scrolls with the arrow keys. The padding lines the first photo up with the page. */}
      <ul
        tabIndex={0}
        aria-label="ภาพจาก Demo Day"
        className="flex snap-x snap-proximity gap-1.5 overflow-x-auto px-5 pb-3 [scrollbar-width:thin] sm:gap-2 sm:px-[max(20px,calc((100vw-1080px)/2+20px))]"
        style={{ scrollbarColor: "var(--site-hair) transparent" }}
      >
        {DEMO_DAY_PHOTOS.map((p, i) => (
          <li key={p.id} className="h-52 shrink-0 snap-center overflow-hidden rounded-[6px] sm:h-72 lg:h-[23rem]" style={{ aspectRatio: `${p.width} / ${p.height}` }}>
            {/* eslint-disable-next-line @next/next/no-img-element -- already sized WebP on our CDN */}
            <img
              src={demoDayPhotoUrl(p.id)}
              srcSet={`${demoDayPhotoUrl(p.id, "small")} ${Math.round(p.width / 2)}w, ${demoDayPhotoUrl(p.id)} ${p.width}w`}
              sizes={`(min-width: 1024px) ${Math.round((368 * p.width) / p.height)}px, (min-width: 640px) ${Math.round((288 * p.width) / p.height)}px, ${Math.round((208 * p.width) / p.height)}px`}
              width={p.width}
              height={p.height}
              alt={p.alt}
              loading={i < 2 ? "eager" : "lazy"}
              decoding="async"
              className="h-full w-full object-cover"
            />
          </li>
        ))}
      </ul>
    </section>
  );
}
