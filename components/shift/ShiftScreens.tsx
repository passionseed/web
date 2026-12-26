import Link from "next/link";

import { SHIFT_COHORT_0, cohortPath } from "@/lib/content/shift-cohort";

import styles from "./shiftPage.module.css";

/** Back to front. All three are on SHIFT[0]'s page, where this leads. */
const SCREENS = [
  { file: "lens", title: "Magnified Lens" },
  { file: "tradbid", title: "TradBid" },
  { file: "kaspt70", title: "ปฏิทิน กสพท70" },
];

/** What seven days looks like: three phones running apps SHIFT students built. */
export function ShiftScreens() {
  return (
    <Link href={cohortPath(SHIFT_COHORT_0)} className={styles.screens}>
      <span className="sr-only">ดูผลงานของรุ่นนี้: </span>
      {SCREENS.map(({ file, title }) => (
        // eslint-disable-next-line @next/next/no-img-element -- already sized WebP
        <img key={file} src={`/shift/testimonial/screen-${file}.webp`} alt={title} width={560} height={996} fetchPriority="high" draggable={false} />
      ))}
    </Link>
  );
}
