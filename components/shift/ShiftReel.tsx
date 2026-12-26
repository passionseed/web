import Link from "next/link";

import { DEMO_DAY_PHOTOS, demoDayPhotoUrl } from "@/components/hackathon/elemental/gallery/demo-day-photos";
import { GALLERY_PATH } from "@/lib/content/home-winners";

import styles from "./shiftPage.module.css";

/** Top to bottom, minus any photo taken off the gallery page. The third one stops in the middle. */
const FRAMES = ["10", "02", "06", "08", "01"].flatMap((id) => DEMO_DAY_PHOTOS.filter((photo) => photo.id === id));

/** What building something real looks like: Demo Day on film, running down the page. It winds in once and stops. */
export function ShiftReel() {
  if (!FRAMES.length) return null;
  return (
    <figure className={styles.reel}>
      <div className={styles.film}>
        {FRAMES.map((photo) => (
          // eslint-disable-next-line @next/next/no-img-element -- already sized WebP on our CDN
          <img
            key={photo.id}
            src={demoDayPhotoUrl(photo.id)}
            srcSet={`${demoDayPhotoUrl(photo.id, "small")} ${Math.round(photo.width / 2)}w, ${demoDayPhotoUrl(photo.id)} ${photo.width}w`}
            sizes="(min-width: 1024px) 560px, 84vw"
            width={photo.width}
            height={photo.height}
            alt={photo.alt}
            fetchPriority={photo.id === "06" ? "high" : undefined}
            decoding="async"
            draggable={false}
          />
        ))}
      </div>
      <figcaption>
        <Link href={GALLERY_PATH}>Demo Day · Elemental Hackathon</Link>
      </figcaption>
    </figure>
  );
}
