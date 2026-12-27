import { existsSync } from "node:fs";
import path from "node:path";
import { SHIFT_COHORTS, bannerPicture, cohortPath } from "@/lib/content/shift-cohort";
import { shiftSocialMetadata } from "@/lib/shift/socialMetadata";

test.each(SHIFT_COHORTS)("$name shares its own banner with an absolute image URL", (cohort) => {
  const image = `https://www.passionseed.org${cohort.bannerSrc}`;
  const metadata = shiftSocialMetadata(cohort, cohort.name, "Description", cohortPath(cohort));
  expect(metadata.openGraph).toMatchObject({
    url: `https://www.passionseed.org${cohortPath(cohort)}`,
    images: [{ url: image, width: 1200, height: 630 }],
  });
  expect(metadata.twitter).toMatchObject({ card: "summary_large_image", images: [image] });
  // The PNG for link previews, and the WebP the pages show.
  for (const file of [cohort.bannerSrc!, bannerPicture(cohort.bannerSrc!)]) {
    expect(existsSync(path.join(process.cwd(), "public", file))).toBe(true);
  }
});
