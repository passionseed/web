"use client";

import type { ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import reading from "@/components/site/reading.module.css";
import { TALENT_SIGNUP_FORM_URL } from "@/components/talent/TalentJoinCard";
import styles from "../wizard.module.css";
import type { ReadinessLevel } from "./ReadinessStep";

interface SelectedCareerInfo {
  titleTh?: string;
  title?: string;
  slug?: string;
  name?: string;
}

interface SelectedSeedInfo {
  title?: string;
  name?: string;
  id?: string;
}

export interface PlanSummaryStepProps {
  readiness?: ReadinessLevel | null;
  selectedCareer?: SelectedCareerInfo | string | null;
  selectedSeed?: SelectedSeedInfo | string | null;
  timeline?: string | null;
  onBook?: () => void;
}

function getCareerTitle(career?: SelectedCareerInfo | string | null): string {
  if (!career) return "ยังไม่ได้เลือก";
  if (typeof career === "string") return career;
  return career.titleTh || career.title || career.name || "ยังไม่ได้เลือก";
}

function getSeedTitle(seed?: SelectedSeedInfo | string | null): string {
  if (!seed) return "ยังไม่ได้เลือก";
  if (typeof seed === "string") return seed;
  return seed.title || seed.name || "ยังไม่ได้เลือก";
}

const CALENDLY_URL = "https://calendly.com/seedpassion/30min";

function buildLineOaDeepLink({ careerTitle }: { careerTitle: string }) {
  const message = `สวัสดีครับ/ค่ะ! ได้ลองค้นหาทิศทางบน PassionSeed อยากปรึกษาพี่ๆ เพิ่มเติมครับ:\n🎯 สายงาน: ${careerTitle}\nอยากสอบถามเกี่ยวกับ Career Exploration ครับ`;

  return `https://line.me/R/oaMessage/@passionseed/?${encodeURIComponent(message)}`;
}

const TALENT_FEATURES = [
  {
    subtitle: "งานจริงจากพาร์ตเนอร์",
    desc: "รับงานฟรีแลนซ์และงานสั้นจากบริษัทพาร์ตเนอร์จริง",
  },
  {
    subtitle: "โปรไฟล์โชว์ผลงานจริง",
    desc: "สร้างโปรไฟล์ Talent ที่รวมผลงานและทักษะของคุณ",
  },
  {
    subtitle: "พี่ๆ คัดงานให้เหมาะกับคุณ",
    desc: "ทีม PassionSeed ช่วยจับคู่งานและดูแลตลอดการทำงาน",
  },
];

const PROJECTSEED_FEATURES = [
  {
    subtitle: "ผลงาน TCAS Round 1 ส่งได้จริง",
    desc: "สร้างโปรเจกต์เด่นที่ใช้งานได้จริง พร้อมยื่นพอร์ต TCAS รอบ 1",
  },
  {
    subtitle: "การันตีสัมภาษณ์ผู้ใช้จริง",
    desc: "สัมภาษณ์และทดสอบผู้ใช้งานจริง ได้ Data & Feedback ชัดเจน",
  },
  {
    subtitle: "เมนทอร์รุ่นพี่จาก TechSeed / BizSeed",
    desc: "คำแนะนำ 1-on-1 จากรุ่นพี่ที่มีประสบการณ์สร้างโปรเจกต์จริง",
  },
  {
    subtitle: "เข้าถึงคอมมูนิตี้ผู้สร้าง",
    desc: "ร่วมเครือข่ายเพื่อนๆ นักสร้างสรรค์ แลกเปลี่ยนไอเดียและช่วยเหลือกัน",
  },
];

export function PlanSummaryStep({
  readiness,
  selectedCareer,
  selectedSeed,
  timeline = "3 เดือน",
  onBook,
}: PlanSummaryStepProps) {
  const effectiveReadiness = readiness ?? "hands_on";
  const isHandsOn = effectiveReadiness === "hands_on";
  const isTalent = effectiveReadiness === "talent";
  const careerTitle = getCareerTitle(selectedCareer);
  const seedTitle = getSeedTitle(selectedSeed);
  const timelineText = timeline || "3 เดือน";

  const lineDeepLink = buildLineOaDeepLink({ careerTitle });

  return (
    <section aria-labelledby="summary-heading">
      <h1 id="summary-heading" className={styles.title}>
        {isTalent
          ? "พร้อมลุยงานจริงกับพาร์ตเนอร์แล้ว!"
          : isHandsOn
            ? "พร้อมลุยสร้างโปรเจกต์ของคุณแล้ว!"
            : "เริ่มต้นค้นหาทิศทางสายอาชีพที่ใช่"}
      </h1>

      <dl className={styles.facts}>
        <div>
          <dt>สายงานเป้าหมาย</dt>
          <dd>{careerTitle}</dd>
        </div>
        <div>
          <dt>โปรเจกต์ชูโรง</dt>
          <dd>{seedTitle}</dd>
        </div>
        <div>
          <dt>ไทม์ไลน์</dt>
          <dd>{timelineText}</dd>
        </div>
      </dl>

      {isTalent ? (
        <Offer
          title="สร้างโปรไฟล์ Talent ของคุณ"
          text="รับงานฟรีแลนซ์และงานจริงจากพาร์ตเนอร์ พร้อมพี่ๆ คอยซัพพอร์ต"
          price="สมัครฟรี"
          features={TALENT_FEATURES}
          href={TALENT_SIGNUP_FORM_URL}
          onBook={onBook}
          note="สมัครฟรี · พี่ๆ ติดต่อกลับเพื่อช่วยสร้างโปรไฟล์และจับคู่งาน"
        >
          สมัครเป็น Talent สร้างโปรไฟล์
        </Offer>
      ) : isHandsOn ? (
        <Offer
          title="ProjectSeed Program"
          text="โปรแกรมเร่งสปีดผลงาน TCAS Round 1 แบบครบวงจร"
          price="ปรึกษาฟรี"
          features={PROJECTSEED_FEATURES}
          href={CALENDLY_URL}
          onBook={onBook}
          note="คุยกับพี่ๆ ฟรี 30 นาที · ช่วยประเมินว่า ProjectSeed เหมาะกับคุณไหม"
        >
          จองคิวปรึกษาฟรี 30 นาที
        </Offer>
      ) : (
        <Offer
          title="ค้นหาทิศทางที่เหมาะกับตัวคุณ"
          text="สำรวจสายอาชีพ อ่านวิเคราะห์ AI Impact และ Reality Check ฟรี"
          href={lineDeepLink}
          onBook={onBook}
          note="ปรึกษาพี่ๆ เมนทอร์ผู้มีประสบการณ์ในสายงานจริงฟรี"
        >
          คุยกับพี่ๆ ช่วยค้นหาทิศทางฟรี บน LINE OA
        </Offer>
      )}
    </section>
  );
}

/** What we suggest next: the price, the one button, then what is in it. */
function Offer({
  title,
  text,
  price,
  features,
  href,
  onBook,
  note,
  children,
}: {
  title: string;
  text: string;
  price?: string;
  features?: { subtitle: string; desc: string }[];
  href: string;
  onBook?: () => void;
  note: string;
  children: ReactNode;
}) {
  return (
    <div className={styles.offer}>
      <h2 className={reading.h2}>{title}</h2>
      <p className={reading.text}>{text}</p>
      {price && <p className={styles.price}>{price}</p>}
      <a href={href} target="_blank" rel="noopener noreferrer" onClick={onBook} className="site-button">
        {children}
        <ArrowRight className="h-4 w-4 flex-none" aria-hidden="true" />
      </a>
      <p className={`${styles.note} mt-3`}>{note}</p>
      {features && (
        <ul className={reading.rows}>
          {features.map((feature) => (
            <li key={feature.subtitle} className="py-4">
              <h3 className={reading.rowTitle}>{feature.subtitle}</h3>
              <p className={reading.rowText}>{feature.desc}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
