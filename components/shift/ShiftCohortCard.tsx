import Image from "next/image";
import { ArrowUpRight } from "lucide-react";

import { ShiftApplyButton } from "@/components/shift/ShiftApplyButton";
import { ShiftAttributedLink } from "@/components/shift/ShiftAttributedLink";
import { ShiftSeatsRemaining } from "@/components/shift/ShiftSeatsRemaining";
import { ShiftParentShare } from "@/components/shift/ShiftParentShare";
import {
  bannerPicture,
  cohortPath,
  formatThaiDate,
  priceLabel,
  signupDateLabel,
  type CohortStatus,
  type ShiftCohort,
} from "@/lib/content/shift-cohort";
import { staticFile } from "@/lib/media/static-file";

import styles from "./shiftGallery.module.css";
import page from "./shiftPage.module.css";

const STATUS: Record<Exclude<CohortStatus, "done">, string> = {
  open: "เปิดรับสมัคร",
  closed: "ปิดรับสมัครแล้ว",
  running: "กำลังลุยอยู่",
};

function RoundBanner({ cohort, sizes, priority, className }: { cohort: ShiftCohort; sizes: string; priority?: boolean; className?: string }) {
  if (!cohort.bannerSrc) return null;
  return (
    <Image src={staticFile(bannerPicture(cohort.bannerSrc))} alt={`โปสเตอร์ ${cohort.name}`} width={1200} height={630} sizes={sizes} priority={priority} className={className} />
  );
}

function RoundFacts({ cohort }: { cohort: ShiftCohort }) {
  return (
    <dl className={styles.facts}>
      <div>
        <dt>วันที่จัด</dt>
        <dd>{formatThaiDate(cohort.startDate, false)} ถึง {formatThaiDate(cohort.endDate, false)}</dd>
      </div>
      <div>
        <dt>เวลาทุกเย็น</dt>
        <dd>{cohort.sessionTime} น.</dd>
      </div>
      <div>
        <dt>ราคา / คน</dt>
        <dd>{priceLabel(cohort)}</dd>
      </div>
      <div>
        <dt>รับทั้งหมด</dt>
        <dd>{cohort.seats} คน</dd>
      </div>
    </dl>
  );
}

/** A round taking sign-ups: the poster, the facts a parent asks, one button. */
export function ShiftOpenRound({ cohort }: { cohort: ShiftCohort }) {
  return (
    <article className={styles.featuredRound} data-shift-reveal>
      <ShiftAttributedLink href={cohortPath(cohort)} className={styles.artLink}>
        <RoundBanner cohort={cohort} sizes="(min-width: 1280px) 740px, (min-width: 900px) 60vw, 100vw" priority className={styles.art} />
      </ShiftAttributedLink>
      <div className={styles.roundInfo}>
        <div className={styles.roundHeader}>
          <h3>{cohort.name}</h3>
        </div>
        <RoundFacts cohort={cohort} />
        <div className={styles.availability}>
          <p>{signupDateLabel(cohort, "สมัครภายใน", false)}</p>
          <ShiftSeatsRemaining round={cohort.round} capacity={cohort.seats} />
        </div>
        <div className={styles.roundActions}>
          <ShiftApplyButton href={cohort.applyUrl} location={`gallery_${cohort.round}`} className={`${styles.apply} site-lead`}>
            สมัครรุ่นนี้
          </ShiftApplyButton>
          <ShiftAttributedLink href={cohortPath(cohort)} className={styles.details}>
            ดูรายละเอียด
            <ArrowUpRight size={18} aria-hidden="true" />
          </ShiftAttributedLink>
        </div>
        <div className={styles.parentShare}>
          <ShiftParentShare cohort={cohort} />
        </div>
      </div>
    </article>
  );
}

/** A round that has closed: its poster, its name and one fact. All of it is the link. */
export function ShiftPastRound({ cohort, status }: { cohort: ShiftCohort; status: CohortStatus }) {
  const shipped = cohort.showcase?.length;
  return (
    <ShiftAttributedLink href={cohortPath(cohort)} className={page.round}>
      <RoundBanner cohort={cohort} sizes="(min-width: 1024px) 260px, 50vw" />
      <h3>{cohort.name}</h3>
      <p>{status !== "done" ? STATUS[status] : shipped ? `${shipped} โปรเจกต์ที่ปล่อยจริง` : `${cohort.seats} คน`}</p>
    </ShiftAttributedLink>
  );
}
