import { ArrowRight, Trophy } from "lucide-react";

import { IntentLink } from "@/components/site/IntentLink";
import { Phrases } from "@/components/about/Phrases";
import { HOME_GALLERY } from "@/lib/content/home";
import { GALLERY_PATH, type HomeGallery as Gallery } from "@/lib/content/home-winners";
import { WinnerTv } from "./WinnerTv";

/** Real work from the hackathon: the winners on a TV and the way to every project. */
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
          {gallery.winners.length > 0 && (
            <div className="mt-5 lg:mt-8">
              {/* A changed list starts the TV again, so its channel always exists. */}
              <WinnerTv key={gallery.winners.map((w) => w.id).join()} winners={gallery.winners} />
            </div>
          )}
        </div>
        <IntentLink href={GALLERY_PATH} className="home-link mt-3 px-1">
          {gallery.total ? HOME_GALLERY.allCount.replace("{n}", String(gallery.total)) : HOME_GALLERY.all}
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </IntentLink>
      </div>
    </section>
  );
}
