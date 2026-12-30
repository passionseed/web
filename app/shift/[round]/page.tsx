import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { ShiftApplyButton } from "@/components/shift/ShiftApplyButton";
import { ShiftAttributedLink } from "@/components/shift/ShiftAttributedLink";
import { ShiftSeatsRemaining } from "@/components/shift/ShiftSeatsRemaining";
import { ShiftParentShare } from "@/components/shift/ShiftParentShare";
import { MetaPixel } from "@/components/shift/MetaPixel";
import { ShiftPageView } from "@/components/shift/ShiftPageView";
import { ShiftPayment } from "@/components/shift/ShiftPayment";
import { ShiftRows, ShiftSection } from "@/components/shift/ShiftSub";
import {
  RoundDeliverables,
  RoundFacts,
  RoundProblem,
  RoundSchedule,
  RoundShowcase,
  RoundSkills,
  RoundTracks,
  RoundVoices,
  RoundWhy,
} from "@/components/shift/round/RoundSections";
import { NewYearFacts, NewYearHero, newYearLook } from "@/components/shift/round/NewYearHero";
import styles from "@/components/shift/shiftSub.module.css";
import { SiteAnswers } from "@/components/site/SiteAnswers";
import { SiteChrome } from "@/components/site/SiteChrome";
import { buildShiftFaqs as buildFaqs } from "@/lib/content/shift-pitch";
import {
  bannerPicture,
  pairDiscountBaht,
  pairTotalDiscountBaht,
  SHIFT_COHORTS,
  cohortDayCount,
  cohortPath,
  cohortStatus,
  formatThaiDateRange,
  getShiftCohort,
  priceLabel,
  signupDateLabel,
  teamSizeLabel,
  type ShiftCohort,
} from "@/lib/content/shift-cohort";
import { shiftSocialMetadata } from "@/lib/shift/socialMetadata";
import { staticFile } from "@/lib/media/static-file";

/** Status flips on Bangkok dates, so re-render at least hourly. */
export const revalidate = 3600;
export const dynamicParams = false;

export function generateStaticParams() {
  return SHIFT_COHORTS.map((cohort) => ({ round: String(cohort.round) }));
}

interface RoundParams {
  params: Promise<{ round: string }>;
}

async function cohortFrom(params: RoundParams["params"]): Promise<ShiftCohort> {
  const cohort = getShiftCohort(Number((await params).round));
  if (!cohort) notFound();
  return cohort;
}

export async function generateMetadata({
  params,
}: RoundParams): Promise<Metadata> {
  const cohort = await cohortFrom(params);
  const path = cohortPath(cohort);
  const days = cohortDayCount(cohort);
  const title = `${cohort.name} | The ${days}-Day Proof-of-Work Sandbox สำหรับ TCAS 1`;
  return {
    title,
    description: `${formatThaiDateRange(cohort.startDate, cohort.endDate)} · พื้นที่ ${days} วัน ปั้นผลงานจริงที่คนนอกได้ลองใช้ เลิกสะสมใบเซอร์ค่ายนั่งฟัง แล้วสร้าง Live Project พร้อมพอร์ต 1 หน้า ยื่นรอบพอร์ตมหาลัยชั้นนำ`,
    keywords: [
      "SHIFT",
      cohort.name,
      "พอร์ต TCAS 1",
      "ทำพอร์ต TCAS",
      "ผลงาน TCAS รอบ 1",
      "โครงงานคอมพิวเตอร์ ม.ปลาย",
      "ค่าย TCAS",
      "PassionSeed",
    ],
    alternates: { canonical: path },
    ...shiftSocialMetadata(
      cohort,
      title,
      `เลิกสะสมใบเซอร์ค่ายนั่งฟัง สร้างโปรเจกต์จริงที่คนนอกได้ลองใช้ใน ${days} วัน พร้อมพอร์ต 1 หน้าสำหรับ TCAS`,
      path,
    ),
  };
}

const baht = (amount: number) => `฿${amount.toLocaleString("en-US")}`;

/**
 * Apply CTA for one round. Once applications close, every CTA on the page
 * turns into a link back to /shift so nobody lands on a dead form.
 */
function ApplyButton({
  cohort,
  children,
  location,
}: {
  cohort: ShiftCohort;
  children: React.ReactNode;
  location: string;
}) {
  if (cohortStatus(cohort) !== "open") {
    return (
      <ShiftAttributedLink href="/shift" className="site-button w-full sm:w-auto">
        <span>ปิดรับสมัครแล้ว · ดูรุ่นอื่น</span>
        <ArrowRight size={18} aria-hidden="true" />
      </ShiftAttributedLink>
    );
  }
  return (
    <ShiftApplyButton className="site-lead w-full sm:w-auto" location={location} href={cohort.applyUrl}>
      {children}
    </ShiftApplyButton>
  );
}

/** Why there is an application, what it costs together, how to pay. Only while the round takes sign-ups. */
function HowToJoin({ cohort }: { cohort: ShiftCohort }) {
  const paid = cohort.priceBaht > 0;
  return (
    <>
      <ShiftSection id="join" title="ทำไมต้องสมัครคัดเลือก">
        <ShiftRows
          rows={[
            {
              title: `รับ ${cohort.seats} คน · ดูแลทั่วถึง`,
              body: `ทำคนเดียวหรือเป็นทีม ${teamSizeLabel(cohort)} ก็ได้ เรียนสกิลใหม่ด้วยกันและช่วยกันหาคนมาลอง ทุกเย็นโชว์ของจริงให้ทั้งห้องดู`,
            },
            ...(paid
              ? [
                  {
                    title: priceLabel(cohort),
                    body: `มากับเพื่อนเป็นคู่ ลดรวม ${baht(pairTotalDiscountBaht(cohort))} (คนละ ${baht(pairDiscountBaht(cohort))}) โอนผ่าน QR พร้อมเพย์ แล้วส่งสลิปทาง LINE เพื่อยืนยันที่นั่ง ถ้าทำครบทุกขั้นตอนทั้ง ${cohortDayCount(cohort)} วันแล้วยังรู้สึกว่าไม่คุ้ม คืนเงินเต็มจำนวน`,
                  },
                ]
              : []),
            {
              title: `สมัคร 2 นาที · ${signupDateLabel(cohort, "ปิด")}`,
              body: "ตอบคำถามสั้นๆ เรื่องคณะเป้าหมายใน TCAS 1 และไอเดียโปรเจกต์ดิบที่อยากลองปั้น",
            },
          ]}
        />
      </ShiftSection>
      {paid && (
        <ShiftSection id="pay" title="จ่ายยังไง">
          <ShiftPayment cohort={cohort} />
        </ShiftSection>
      )}
    </>
  );
}

function buildJsonLd(cohort: ShiftCohort, faqs: ReturnType<typeof buildFaqs>) {
  const url = `https://www.passionseed.org${cohortPath(cohort)}`;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Course",
        "@id": `${url}#course`,
        name: `${cohort.name}: The ${cohortDayCount(cohort)}-Day Proof-of-Work Sandbox`,
        description:
          `A ${cohortDayCount(cohort)}-day intensive crucible where high school and early university students build a live artifact, test it with real outside users, and formulate a 1-page TCAS defense case study.`,
        provider: {
          "@type": "Organization",
          name: "PassionSeed",
          url: "https://www.passionseed.org",
        },
        educationalLevel: "High School (M.4–M.6) / University Undergraduate",
        offers: [
          {
            "@type": "Offer",
            category: "Tuition",
            price: String(cohort.priceBaht),
            priceCurrency: "THB",
            availability: "https://schema.org/LimitedAvailability",
          },
        ],
      },
      {
        "@type": "FAQPage",
        "@id": `${url}#faq`,
        mainEntity: faqs.map((faq) => ({
          "@type": "Question",
          name: faq.q,
          acceptedAnswer: {
            "@type": "Answer",
            text: faq.a,
          },
        })),
      },
    ],
  };
}

export default async function ShiftRoundPage({ params }: RoundParams) {
  const cohort = await cohortFrom(params);
  const isOpen = cohortStatus(cohort) === "open";
  const faqs = buildFaqs(cohort);
  const shiftJsonLd = buildJsonLd(cohort, faqs);
  const newYear = cohort.look === "new-year";
  const join = (
    <>
      <div className={styles.actions}>
        <ApplyButton cohort={cohort} location="hero">
          จองที่นั่ง {cohort.name}
        </ApplyButton>
      </div>
      {isOpen && (
        <div className="mt-4">
          <ShiftSeatsRemaining round={cohort.round} capacity={cohort.seats} />
          <ShiftParentShare cohort={cohort} />
        </div>
      )}
    </>
  );

  return (
    <SiteChrome src={`shift-${cohort.round}`} stars={!newYear} underNav className={newYear ? newYearLook : ""}>
      <div className={styles.page} lang="th">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(shiftJsonLd) }}
        />
        <ShiftPageView pagePath={cohortPath(cohort)} />
        <MetaPixel pagePath={cohortPath(cohort)} viewContent={{ content_name: cohort.name }} />

        <main className="site-wrap">
          {newYear ? (
            <>
              <NewYearHero cohort={cohort} />
              <NewYearFacts cohort={cohort} open={isOpen}>
                {join}
              </NewYearFacts>
            </>
          ) : (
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
                <h1 className="site-first-title">
                  <span className={styles.name}>{cohort.name}</span>
                  <span className={styles.pitch}>{cohortDayCount(cohort)} วัน ปั้น 1 โปรเจกต์จริง</span>
                </h1>
                <p className="site-first-line">
                  {formatThaiDateRange(cohort.startDate, cohort.endDate)}
                  {isOpen && ` · ${signupDateLabel(cohort, "ปิดรับสมัคร")}`}
                </p>
                {join}
              </div>
            </div>
          )}

          <RoundFacts cohort={cohort} />
          <RoundShowcase cohort={cohort} />
          <RoundProblem />
          <RoundSchedule cohort={cohort} />
          <RoundSkills cohort={cohort} />
          <RoundWhy />
          <RoundTracks />
          <RoundDeliverables cohort={cohort} />
          <RoundVoices />
          {isOpen && <HowToJoin cohort={cohort} />}

          <ShiftSection id="faq" title="คำถามที่เจอบ่อย">
            <SiteAnswers rows={faqs} />
            <div className={styles.actions}>
              <ApplyButton cohort={cohort} location="final_cta">
                จองที่นั่ง {cohort.name}
              </ApplyButton>
            </div>
          </ShiftSection>
        </main>

        {isOpen && (
          <div className={`${styles.bar} ${styles.barInPage}`}>
            <div>
              <p>
                {cohort.name}
                {cohort.priceBaht > 0 && ` · ${priceLabel(cohort)}`}
              </p>
              <ShiftApplyButton className="site-lead" location="sticky_bar" href={cohort.applyUrl}>
                สมัครเลย
              </ShiftApplyButton>
            </div>
          </div>
        )}
      </div>
    </SiteChrome>
  );
}
