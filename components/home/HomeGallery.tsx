import Link from "next/link";
import { ArrowRight, Trophy } from "lucide-react";

import { Phrases } from "@/components/about/Phrases";
import { DEMO_DAY_PHOTOS, demoDayPhotoUrl } from "@/components/hackathon/elemental/gallery/demo-day-photos";
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { HOME_GALLERY } from "@/lib/content/home";
import { GALLERY_PATH, HOME_PHOTO_IDS, type HomeGallery as Gallery } from "@/lib/content/home-winners";
import { WinnerTv } from "./WinnerTv";

/** The photos the home page shows, in its own order, minus any taken off the gallery page. */
const PHOTOS = HOME_PHOTO_IDS.flatMap((id) => DEMO_DAY_PHOTOS.filter((photo) => photo.id === id));

/** Demo Day as a strip of film: swipe it sideways. */
function FilmStrip() {
  return (
    <div className="home-film">
      <ul tabIndex={0} aria-label={HOME_GALLERY.photos.replace("|", "")} className="home-film-frames">
        {PHOTOS.map((photo) => (
          <li key={photo.id} className="home-film-frame">
            {/* eslint-disable-next-line @next/next/no-img-element -- already sized WebP on our CDN */}
            <img
              src={demoDayPhotoUrl(photo.id, "small")}
              width={Math.round(photo.width / 2)}
              height={photo.height / 2}
              alt={photo.alt}
              loading="lazy"
              decoding="async"
            />
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Real work from the hackathon: the winners on a TV, the day itself on film, and the way to every project. */
export function HomeGallery({ gallery }: { gallery: Gallery }) {
  return (
    <section id="gallery" className="home-section">
      <div className="home-wrap">
        <div className="site-card">
          <h2 className="site-card-title">
            <Trophy aria-hidden="true" />
            <span>
              <Phrases text={HOME_GALLERY.heading} />
            </span>
          </h2>
          <p className="home-soft mt-3 text-base leading-relaxed">
            <Phrases text={HOME_GALLERY.what.replace("{grades}", ELEMENTAL.gradesTh)} />
          </p>
          {gallery.winners.length > 0 && (
            <div className="mt-6 lg:mt-9">
              {/* A changed list starts the TV again, so its channel always exists. */}
              <WinnerTv key={gallery.winners.map((w) => w.id).join()} winners={gallery.winners} />
            </div>
          )}
        </div>
      </div>
      <FilmStrip />
      <div className="home-wrap flex flex-wrap items-center justify-between gap-x-8">
        <p className="home-muted text-[15px]">
          <Phrases text={HOME_GALLERY.photos} />
        </p>
        <Link href={GALLERY_PATH} className="home-link">
          {gallery.total ? HOME_GALLERY.allCount.replace("{n}", String(gallery.total)) : HOME_GALLERY.all}
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}
