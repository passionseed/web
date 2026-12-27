"use client";

import Link from "next/link";
import { useEffect, type ComponentType, type CSSProperties } from "react";
import { ArrowRight, Plus } from "lucide-react";

import {
  GuidelineIllustration,
  MentorshipIllustration,
  TesterIllustration,
} from "@/components/hackathon/Illustrations";
import { BackLink } from "@/components/site/BackLink";
import { LangProvider, useLang } from "@/lib/hackathon/gallery-lang";
import { Creature } from "./Creature";
import styles from "./healthcare.module.css";
import { TimelineDial } from "./TimelineDial";
import { HEALTHCARE_TRACKS } from "./tracks";

type Copy = { en: string; th: string };

const SUPPORT: { title: Copy; text: Copy; Drawing: ComponentType<{ className?: string }> }[] = [
  {
    Drawing: MentorshipIllustration,
    title: { en: "Personal Mentorship", th: "พี่เลี้ยงส่วนตัว" },
    text: {
      en: "Each team was assigned a dedicated mentor who provided close guidance and feedback.",
      th: "เรามีการจัดสรร Mentor ประจำแต่ละกลุ่มเพื่อคอยให้คำปรึกษาและ Feedback อย่างใกล้ชิด",
    },
  },
  {
    Drawing: GuidelineIllustration,
    title: { en: "Learning Guideline", th: "แนวทางการเรียนรู้" },
    text: {
      en: "A Design Thinking curriculum focused on hands-on creation, building functional prototypes with step-by-step guidance.",
      th: "หลักสูตร Design Thinking ที่มุ่งเน้นการลงมือทำจริงเพื่อให้ได้ผลงานที่ใช้งานได้จริง (Functional Prototype) และมีเว็บคอย guide ทางให้ในแต่ละขั้นตอน",
    },
  },
  {
    Drawing: TesterIllustration,
    title: { en: "User Testing", th: "การทดสอบกับผู้ใช้จริง" },
    text: {
      en: "The key step was testing prototypes with real users, gathering feedback to refine the product.",
      th: "หัวใจสำคัญคือการนำ Prototype ไปทดลองใช้จริง เพื่อรับ Feedback มาพัฒนาผลงานให้แม่นยำ",
    },
  },
];

const JOINING: { title: Copy; text: Copy[] }[] = [
  {
    title: { en: "Who can join?", th: "ใครเข้าร่วมได้?" },
    text: [
      {
        en: "Track 1: High school or equivalent (Vocational Certificate)",
        th: "Track 1: ระดับมัธยมศึกษา หรือเทียบเท่า (ปวช.)",
      },
      {
        en: "Track 2: University level (Bachelor's – Doctoral) or equivalent",
        th: "Track 2: ระดับมหาวิทยาลัย (ปริญญาตรี - ปริญญาเอก) หรือเทียบเท่า (ปวส.)",
      },
      { en: "All backgrounds welcome, no field restriction", th: "ทุกพื้นฐาน ไม่จำกัดสาขา" },
    ],
  },
  {
    title: { en: "Team Format", th: "รูปแบบทีม" },
    text: [
      { en: "2–5 members per team", th: "ทีมละ 2–5 คน" },
      { en: "Can register solo and join via team matching", th: "สามารถสมัครเดี่ยว แล้วมาทีม matching ได้" },
    ],
  },
];

const AFTER: { title: Copy; text: Copy }[] = [
  {
    title: { en: "Showcase in Futurist Fest", th: "แสดงผลงานใน Futurist Fest" },
    text: {
      en: "Present products to the public at Futurist Fest",
      th: "การนำเสนอผลงานในงาน Futurist Fest ต่อหน้าสาธารณชน",
    },
  },
  {
    title: { en: "Expand Your Network", th: "ขยายเครือข่าย" },
    text: {
      en: "Connect with researchers, experts, and industry investors",
      th: "การเชื่อมต่อกับนักวิจัย ผู้เชี่ยวชาญ และนักลงทุนในอุตสาหกรรม",
    },
  },
  {
    title: { en: "Real-world Incubation", th: "บ่มเพาะสู่โลกจริง" },
    text: {
      en: "Opportunity to develop ideas and prototypes beyond the program",
      th: "โอกาสพัฒนาแนวคิดและ Prototype ต่อหลังจบโครงการ",
    },
  },
];

const PARTNERS: { name: string; src: string; text: Copy }[] = [
  {
    name: "AMSA Thailand",
    src: "/hackathon/healthcare/amsa.webp",
    text: {
      en: "A medical student network working on public health, knowledge exchange, and health collaboration",
      th: "เครือข่ายนักศึกษาแพทย์ที่ทำงานด้านสาธารณสุข การแลกเปลี่ยนความรู้ และความร่วมมือด้านสุขภาพ",
    },
  },
  {
    name: "STEM Like Her",
    src: "/hackathon/healthcare/stem-like-her.webp",
    text: {
      en: "A student organization supporting and inspiring women and youth in STEM",
      th: "องค์กรนักศึกษาที่สนับสนุนและสร้างแรงบันดาลใจให้ผู้หญิงและเยาวชนในสาย STEM",
    },
  },
];

const SPONSORS = [
  { src: "/hackathon/healthcare/sponsor-skinx.webp", alt: "SkinX" },
  { src: "/hackathon/healthcare/sponsor-garnier.webp", alt: "Garnier" },
  { src: "/hackathon/healthcare/sponsor-herb-guardian.webp", alt: "Herb Guardian" },
  { src: "/hackathon/healthcare/sponsor-zenichub.webp", alt: "ZenicHub" },
  { src: "/hackathon/healthcare/sponsor-onecha.webp", alt: "OneCha" },
  { src: "/hackathon/healthcare/sponsor-cocori.webp", alt: "Cocori" },
];

/** One colour per track, as on the original page. */
const TRACK_COLOURS = ["#91c4e3", "#b9a6d0", "#7ecbb4"];

/**
 * The Next Decade: Healthcare (2026), kept as a record in its own underwater look: black water, the
 * event's sea animals, and the glowing name. Only the header and footer are the site's.
 */
export function HealthcarePast({ isLoggedIn }: { isLoggedIn: boolean }) {
  return (
    <LangProvider first="th">
      <HealthcareRecord isLoggedIn={isLoggedIn} />
    </LangProvider>
  );
}

function HealthcareRecord({ isLoggedIn }: { isLoggedIn: boolean }) {
  const { lang, setLang } = useLang();
  const say = (copy: Copy) => copy[lang];
  const L = (en: string, th: string) => (lang === "th" ? th : en);

  useEffect(() => {
    // Analytics only: a failure never reaches the reader.
    void fetch("/api/hackathon/track-view", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        page_path: "/hackathon/past/healthcare",
        referrer: document.referrer || null,
      }),
    }).catch(() => undefined);
  }, []);

  return (
    <div className={styles.page} lang={lang}>
      <header className={styles.hero}>
        <Creature animal="jellyfish" className={styles.heroLeft} depth={0.1} eager />
        <Creature animal="jellyfish" className={styles.heroRight} depth={0.16} eager />
        <Creature animal="moon-jelly" className={styles.heroMoon} depth={-0.12} eager />

        <div className={styles.heroBar}>
          <BackLink href="/hackathon/past">{L("Past hackathons", "Hackathon ที่ผ่านมา")}</BackLink>
          <div className={styles.langs} role="group" aria-label="Language / ภาษา">
            <button type="button" aria-label="ภาษาไทย" aria-pressed={lang === "th"} onClick={() => setLang("th")}>
              TH
            </button>
            <button type="button" aria-label="English" aria-pressed={lang === "en"} onClick={() => setLang("en")}>
              EN
            </button>
          </div>
        </div>

        <div className={styles.heroBody}>
          <h1>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/hackathon/healthcare/logo.webp"
              alt="The Next Decade Hackathon 2026"
              width={1200}
              height={617}
              fetchPriority="high"
              className={styles.logo}
            />
          </h1>
          <p className={styles.handwriting} lang="en">
            Preventive &amp; Predictive Healthcare
          </p>
          <div className={styles.actions}>
            <Link href="/hackathon/gallery" className="site-button">
              {L("Browse Products", "ดูผลงานทั้งหมด")}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            {isLoggedIn && (
              <Link href="/hackathon/dashboard" className="site-button-ghost">
                {L("Participant Dashboard", "แดชบอร์ดผู้เข้าแข่งขัน")}
              </Link>
            )}
          </div>
        </div>
      </header>

      <section className={`${styles.section} ${styles.story}`}>
        <div>
          <h2 className={styles.h2}>{L("Watch the Story", "ดูเรื่องราวของเรา")}</h2>
          <p className={styles.lede}>{L("See what we built together", "ดูว่าเรากำลังสร้างอะไรด้วยกัน")}</p>
          <Creature animal="moon-jelly" className={styles.storyMoon} depth={0.16} />
        </div>
        <iframe
          src="https://www.instagram.com/reel/DV99mPwCV-D/embed/"
          title={L("Watch the Story", "ดูเรื่องราวของเรา")}
          loading="lazy"
          allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"
          className={styles.video}
        />
      </section>

      <section className={styles.section}>
        <h2 className={styles.h2}>{L("9 Problems, 3 Tracks", "9 โจทย์, 3 แทร็ก")}</h2>
        <div className={`site-answers ${styles.tracks}`} lang="en">
          {HEALTHCARE_TRACKS.map((track, i) => (
            <details key={track.name} open={i === 0} style={{ "--track": TRACK_COLOURS[i] } as CSSProperties}>
              <summary>
                {track.name}
                <Plus aria-hidden="true" />
              </summary>
              <dl>
                {track.problems.map((problem) => (
                  <div key={problem.num}>
                    <dt>{problem.title}</dt>
                    <dd>{problem.brief}</dd>
                  </div>
                ))}
              </dl>
            </details>
          ))}
        </div>
        <Link href="/hackathon/challenge" className="site-link mt-6">
          {L("View Full Challenge Brief", "ดูโจทย์ทั้งหมด")}
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </section>

      <section className={styles.section}>
        <Creature animal="jellyfish" className={styles.supportJelly} depth={0.08} />
        <h2 className={styles.h2}>{L("Anyone Can Make an Impact", "ใครก็สร้างผลกระทบได้")}</h2>
        <ul className={styles.support}>
          {SUPPORT.map(({ title, text, Drawing }) => (
            <li key={title.en}>
              <Drawing />
              <div>
                <h3 className={styles.h3}>{say(title)}</h3>
                <p>{say(text)}</p>
              </div>
            </li>
          ))}
        </ul>
        <div className={styles.joining}>
          {JOINING.map((group) => (
            <div key={group.title.en}>
              <h3 className={styles.h3}>{say(group.title)}</h3>
              <ul>
                {group.text.map((line) => (
                  <li key={line.en}>{say(line)}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <TimelineDial title="Event Timeline" />

      <section className={`${styles.section} ${styles.after}`}>
        <div>
          <h2 className={styles.h2}>{L("Beyond the Hackathon", "ไม่จบแค่การแข่งขัน")}</h2>
          <ul className={styles.afterRows}>
            {AFTER.map((row) => (
              <li key={row.title.en}>
                <h3 className={styles.h3}>{say(row.title)}</h3>
                <p>{say(row.text)}</p>
              </li>
            ))}
          </ul>
        </div>
        <FuturistTicket finale={L("The Grand Finale", "งานแสดงผลงานรอบสุดท้าย")} />
      </section>

      <section className={styles.section}>
        <h2 className={styles.h2}>{L("Organizations & Partners", "องค์กรและพาร์ทเนอร์")}</h2>
        <ul className={styles.partners}>
          {PARTNERS.map((partner) => (
            <li key={partner.name}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={partner.src} alt="" width={160} height={160} loading="lazy" />
              <div>
                <h3 className={styles.h3}>{partner.name}</h3>
                <p>{say(partner.text)}</p>
              </div>
            </li>
          ))}
        </ul>
        <h3 className={`${styles.h3} mt-14`}>{L("Thank you to our sponsors", "ขอบคุณผู้สนับสนุน")}</h3>
        <div className={styles.sponsors}>
          {SPONSORS.map((sponsor) => (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img key={sponsor.alt} src={sponsor.src} alt={sponsor.alt} loading="lazy" decoding="async" />
          ))}
        </div>
      </section>

      <section className={styles.ending}>
        <Creature animal="whale" className={styles.whale} depth={0.06} />
        <h2 className={styles.h2}>{L("All products are ready to explore", "ผลงานทั้งหมดพร้อมให้สำรวจแล้ว")}</h2>
        <p className={styles.lede}>
          {L(
            "872 people signed up to build real health products across 9 problems.",
            "ผู้สมัคร 872 คน สร้างผลิตภัณฑ์ที่แก้ปัญหาสุขภาพจริงใน 9 ปัญหา",
          )}
        </p>
        <div className={styles.actions}>
          <Link href="/hackathon/gallery/match" className="site-button">
            {L("Find your match", "หาผลงานที่ใช่สำหรับคุณ")}
          </Link>
          <Link href="/hackathon/gallery" className="site-button-ghost">
            {L("Browse All Products", "ดูผลงานทั้งหมด")}
          </Link>
        </div>
      </section>
    </div>
  );
}

/** The original page's pass to Futurist Fest, the event's last day. */
function FuturistTicket({ finale }: { finale: string }) {
  return (
    <div className={styles.ticket}>
      <div>
        <p className={styles.ticketName} lang="en">
          FUTURIST
        </p>
        <p className={styles.ticketFinale}>{finale}</p>
      </div>
      <dl lang="en">
        <div>
          <dt>Pass type</dt>
          <dd>Special invite</dd>
        </div>
        <div>
          <dt>Role</dt>
          <dd>Innovator</dd>
        </div>
      </dl>
    </div>
  );
}
