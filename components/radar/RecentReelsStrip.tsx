import Image from "next/image";
import Link from "next/link";
import { Play } from "lucide-react";
import type { RecentRadarReel } from "@/lib/radar/recent-reels";

/**
 * "จากคลิปไหน?": the hub's strip of recent reels (spec section 1, bio links).
 * Bio links always land on the hub, so a student who saw an older reel taps
 * it here and opens that career at that guide page (level). Renders nothing
 * when no reel is mapped yet.
 */
export function RecentReelsStrip({ reels }: { reels: RecentRadarReel[] }) {
  if (reels.length === 0) return null;

  return (
    <section aria-labelledby="radar-recent-reels-heading">
      <div className="site-wrap pb-6">
        <h2
          id="radar-recent-reels-heading"
          className="font-kodchasan text-lg font-bold"
        >
          จากคลิปไหน?
        </h2>
        <p className="site-muted mt-0.5 text-sm">
          แตะคลิปที่เห็น แล้วเล่นต่อตรงด่านนั้นได้เลย
        </p>
        <ul className="-mx-5 mt-3 flex snap-x gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none] sm:mx-0 sm:px-0 [&::-webkit-scrollbar]:hidden">
          {reels.map((reel) => (
            <li key={`${reel.fieldSlug}-${reel.pageKey ?? "top"}`} className="shrink-0 snap-start">
              <RecentReelTile reel={reel} />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function RecentReelTile({ reel }: { reel: RecentRadarReel }) {
  return (
    <Link href={reel.href} className="radar-reel">
      <span className="relative flex h-14 w-10 shrink-0 items-center justify-center overflow-hidden rounded-md bg-[color:var(--site-ink-raised)]">
        {reel.posterUrl ? (
          <Image
            src={reel.posterUrl}
            alt=""
            width={40}
            height={56}
            className="h-full w-full object-cover"
          />
        ) : (
          <Play aria-hidden className="h-4 w-4 text-[color:var(--site-muted)]" />
        )}
      </span>
      <span className="min-w-0">
        <span className="block truncate text-sm font-semibold">
          {reel.careerLabelTh}
        </span>
        {reel.pageTitleTh ? (
          <span className="site-muted block truncate text-xs">
            {reel.pageTitleTh}
          </span>
        ) : null}
      </span>
    </Link>
  );
}
