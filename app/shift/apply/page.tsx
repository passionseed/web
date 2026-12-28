import type { Metadata } from "next";
import Image from "next/image";
import { shiftSocialMetadata } from "@/lib/shift/socialMetadata";

import { ShiftApplyForm } from "@/components/shift/ShiftApplyForm";
import {
  ClosedRoundNotice,
  CohortQuickFacts,
  RoundSwitcher,
} from "@/components/shift/apply/ApplyGuides";
import { MetaPixel } from "@/components/shift/MetaPixel";
import { ShiftPageView } from "@/components/shift/ShiftPageView";
import { RestoredApplyDone } from "@/components/shift/apply/RestoredApplyDone";
import { BringAFriendBanner } from "@/components/shift/apply/BringAFriend";
import styles from "@/components/shift/shiftSub.module.css";
import { SiteChrome } from "@/components/site/SiteChrome";
import {
  bannerPicture,
  cohortStatus,
  formatThaiDate,
  getEffectiveCohort,
  getOpenCohorts,
  type ShiftCohort,
} from "@/lib/content/shift-cohort";
import { staticFile } from "@/lib/media/static-file";

interface ApplySearchParams {
  round?: string;
  utm_source?: string;
}

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<ApplySearchParams>;
}): Promise<Metadata> {
  const cohort = getEffectiveCohort((await searchParams).round);
  const title = `สมัคร ${cohort.name} | PassionSeed`;
  const description = `สมัคร ${cohort.name} ใช้เวลา 2 นาที ไม่ต้องล็อกอิน`;
  return {
    title,
    description,
    alternates: { canonical: cohort.applyUrl },
    ...shiftSocialMetadata(cohort, title, description, cohort.applyUrl, cohort.applyPreviewSrc),
  };
}

/** A closed round: its poster, what to do instead, one button. */
function ClosedRound({ cohort, open }: { cohort: ShiftCohort; open: ShiftCohort[] }) {
  return (
    <div className="site-first">
      {cohort.bannerSrc && (
        <div className={styles.picture}>
          <Image
            src={staticFile(bannerPicture(cohort.bannerSrc))}
            alt={`โปสเตอร์ ${cohort.name}`}
            width={1200}
            height={630}
            sizes="(min-width: 1024px) 600px, 92vw"
            priority
          />
        </div>
      )}
      <div className="site-first-copy">
        <ClosedRoundNotice requested={cohort} open={open} />
      </div>
    </div>
  );
}

export default async function ShiftApplyPage({
  searchParams,
}: {
  searchParams: Promise<ApplySearchParams>;
}) {
  const { round, utm_source: source } = await searchParams;
  // `?round=2` picks the round; missing or unknown means the next open one.
  const cohort = getEffectiveCohort(round);
  const openCohorts = getOpenCohorts();
  const isOpen = cohortStatus(cohort) === "open";

  return (
    <SiteChrome src="shift-apply" stars underNav>
      <div className={styles.page} lang="th">
        <ShiftPageView pagePath="/shift/apply" />
        <MetaPixel pagePath="/shift/apply" />

        <main className="site-wrap">
          {isOpen ? (
            <div className={`site-first ${styles.applyForm}`}>
              <div className={styles.form}>
                <h1 className="site-first-title">สมัคร {cohort.name}</h1>
                {/* No seat count here: the register page only asks, it doesn't count down. */}
                <p className="site-first-line">
                  ใช้เวลา 2 นาที ไม่ต้องล็อกอิน · ปิดรับ {formatThaiDate(cohort.applyDeadline)}
                </p>

                <BringAFriendBanner cohort={cohort} />
                <RoundSwitcher current={cohort} open={openCohorts} />

                <div className="mt-8">
                  <ShiftApplyForm
                    cohort={cohort}
                    source={source}
                    otherRounds={openCohorts.filter((c) => c.round !== cohort.round)}
                    intro={<CohortQuickFacts cohort={cohort} />}
                  />
                </div>
              </div>
            </div>
          ) : (
            <RestoredApplyDone cohort={cohort}>
              <ClosedRound cohort={cohort} open={openCohorts} />
            </RestoredApplyDone>
          )}
        </main>
      </div>
    </SiteChrome>
  );
}
