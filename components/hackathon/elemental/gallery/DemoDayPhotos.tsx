import { DEMO_DAY_PHOTOS, demoDayPhotoUrl } from "./demo-day-photos";

/** One swipeable row of Demo Day photos between the gallery's title and its projects. */
export function DemoDayPhotos() {
  return (
    // Focusable so the row also scrolls with the arrow keys. The padding lines the first photo up with the page.
    <ul tabIndex={0} aria-label="ภาพจาก Demo Day" className="gallery-photos">
      {DEMO_DAY_PHOTOS.map((p, i) => (
        <li key={p.id} style={{ aspectRatio: `${p.width} / ${p.height}` }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- already sized WebP on our CDN */}
          <img
            src={demoDayPhotoUrl(p.id)}
            srcSet={`${demoDayPhotoUrl(p.id, "small")} ${Math.round(p.width / 2)}w, ${demoDayPhotoUrl(p.id)} ${p.width}w`}
            sizes={`(min-width: 640px) ${Math.round((340 * p.width) / p.height)}px, ${Math.round((208 * p.width) / p.height)}px`}
            width={p.width}
            height={p.height}
            alt={p.alt}
            loading={i < 2 ? "eager" : "lazy"}
            decoding="async"
          />
        </li>
      ))}
    </ul>
  );
}
