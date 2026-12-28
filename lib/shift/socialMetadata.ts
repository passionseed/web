import type { Metadata } from "next";
import { cohortDayCount, type ShiftCohort } from "@/lib/content/shift-cohort";

/** Explicit page metadata prevents social crawlers from choosing payment images. */
export function shiftSocialMetadata(
  cohort: ShiftCohort,
  title: string,
  description: string,
  path: string,
  /** Use this preview instead of the round's banner, e.g. the register link's own card. */
  imageSrc?: string,
): Pick<Metadata, "openGraph" | "twitter"> {
  const image = new URL(
    imageSrc ?? cohort.bannerSrc ?? `/shift/banners/shift-${cohort.round}.png`,
    "https://www.passionseed.org",
  ).href;
  return {
    openGraph: {
      title,
      description,
      url: `https://www.passionseed.org${path}`,
      type: "website",
      images: [{ url: image, width: 1200, height: 630, alt: `${cohort.name} | ${cohortDayCount(cohort)} วัน ปั้น 1 โปรเจกต์จริง` }],
    },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}
