import { EL_GROUND } from "@/components/hackathon/poster/elemental/brand";

import { display } from "./GalleryShell";
import { DEMO_DAY_PHOTOS, demoDayPhotoUrl } from "./demo-day-photos";

/** One swipeable row of Demo Day photos between the gallery's title and its projects. */
export function DemoDayPhotos() {
  return (
    <section aria-labelledby="demo-day-photos" className="pb-12 sm:pb-16">
      <div className="mx-auto flex max-w-6xl flex-wrap items-baseline gap-x-4 gap-y-1 px-4 pb-4 sm:px-8">
        <h2 id="demo-day-photos" className="text-3xl italic sm:text-4xl" style={display}>
          Demo Day
        </h2>
        <p className="text-[15px]" style={{ color: EL_GROUND.secondary }}>
          เสาร์ 12 ธ.ค. 2569 · ตึก CSII จุฬาฯ
        </p>
      </div>
      {/* Focusable so the row also scrolls with the arrow keys. The padding lines the first photo up with the page. */}
      <ul
        tabIndex={0}
        aria-label="ภาพจาก Demo Day"
        className="flex snap-x snap-proximity gap-1.5 overflow-x-auto px-4 pb-3 [scrollbar-width:thin] sm:gap-2 sm:px-[max(2rem,calc((100vw-72rem)/2+2rem))]"
        style={{ scrollbarColor: `${EL_GROUND.rule} transparent` }}
      >
        {DEMO_DAY_PHOTOS.map((p, i) => (
          <li key={p.id} className="h-52 shrink-0 snap-center sm:h-72 lg:h-[23rem]" style={{ aspectRatio: `${p.width} / ${p.height}` }}>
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
