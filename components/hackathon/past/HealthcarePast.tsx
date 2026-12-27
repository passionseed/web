"use client";

import Link from "next/link";
import { useEffect } from "react";
import { ArrowRight, Plus } from "lucide-react";

import { BackLink } from "@/components/site/BackLink";
import reading from "@/components/site/reading.module.css";
import { LangProvider, useLang } from "@/lib/hackathon/gallery-lang";
import styles from "./healthcare.module.css";
import { HEALTHCARE_TIMELINE } from "./timeline";
import { HEALTHCARE_TRACKS } from "./tracks";

type Copy = { en: string; th: string };

const SUPPORT: { title: Copy; text: Copy }[] = [
  {
    title: { en: "Personal Mentorship", th: "พี่เลี้ยงส่วนตัว" },
    text: {
      en: "Each team was assigned a dedicated mentor who provided close guidance and feedback.",
      th: "เรามีการจัดสรร Mentor ประจำแต่ละกลุ่มเพื่อคอยให้คำปรึกษาและ Feedback อย่างใกล้ชิด",
    },
  },
  {
    title: { en: "Learning Guideline", th: "แนวทางการเรียนรู้" },
    text: {
      en: "A Design Thinking curriculum focused on hands-on creation, building functional prototypes with step-by-step guidance.",
      th: "หลักสูตร Design Thinking ที่มุ่งเน้นการลงมือทำจริงเพื่อให้ได้ผลงานที่ใช้งานได้จริง (Functional Prototype) และมีเว็บคอย guide ทางให้ในแต่ละขั้นตอน",
    },
  },
  {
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
    src: "/hackathon/AMSA.png",
    text: {
      en: "A medical student network working on public health, knowledge exchange, and health collaboration",
      th: "เครือข่ายนักศึกษาแพทย์ที่ทำงานด้านสาธารณสุข การแลกเปลี่ยนความรู้ และความร่วมมือด้านสุขภาพ",
    },
  },
  {
    name: "STEM Like Her",
    src: "/hackathon/StemLike.png",
    text: {
      en: "A student organization supporting and inspiring women and youth in STEM",
      th: "องค์กรนักศึกษาที่สนับสนุนและสร้างแรงบันดาลใจให้ผู้หญิงและเยาวชนในสาย STEM",
    },
  },
];

const SPONSORS = [
  { src: "/hackathon/sponsors/skinx.png", alt: "SkinX" },
  { src: "/hackathon/sponsors/garnier.png", alt: "Garnier" },
  { src: "/hackathon/sponsors/herb-guardian.png", alt: "Herb Guardian" },
  { src: "/hackathon/sponsors/zenichub.png", alt: "ZenicHub" },
  { src: "/hackathon/sponsors/onecha.png", alt: "OneCha" },
  { src: "/hackathon/sponsors/cocori.png", alt: "Cocori" },
];

/** The Next Decade: Healthcare (2026), kept as a record in the site look. */
export function HealthcarePast({ isLoggedIn }: { isLoggedIn: boolean }) {
  return (
    <LangProvider>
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
    <div className={reading.page} lang={lang}>
      <BackLink href="/hackathon/past">{L("Past hackathons", "Hackathon ที่ผ่านมา")}</BackLink>

      <h1>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/hackathon/HackLogo.png"
          alt="The Next Decade Hackathon 2026: Preventive & Predictive Healthcare"
          className={styles.logo}
        />
      </h1>
      <p className={`${reading.lede} !text-[var(--site-paper)]`}>
        {L("Preventive & Predictive Healthcare and Mental Health", "สุขภาพเชิงป้องกันและสุขภาพจิต")}
      </p>
      <p className={reading.text}>
        {L(
          "872 people signed up to build real health products across 9 problems.",
          "ผู้สมัคร 872 คน สร้างผลิตภัณฑ์ที่แก้ปัญหาสุขภาพจริงใน 9 ปัญหา",
        )}
      </p>
      <div className={reading.actions}>
        <Link href="/hackathon/gallery" className="site-button">
          {L("Browse Products", "ดูผลงานทั้งหมด")}
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
        {isLoggedIn && (
          <Link href="/hackathon/dashboard" className="site-button-ghost">
            {L("Participant Dashboard", "แดชบอร์ดผู้เข้าแข่งขัน")}
          </Link>
        )}
        <Link href="/hackathon/gallery/match" className="site-link">
          {L("Find your match", "หาผลงานที่ใช่สำหรับคุณ")}
        </Link>
      </div>
      <div className={styles.langs} role="group" aria-label="Language / ภาษา">
        <button type="button" className="site-chip" aria-pressed={lang === "th"} onClick={() => setLang("th")}>
          ภาษาไทย
        </button>
        <button type="button" className="site-chip" aria-pressed={lang === "en"} onClick={() => setLang("en")}>
          English
        </button>
      </div>

      <section className={reading.section}>
        <h2 className={reading.h2}>{L("Watch the Story", "ดูเรื่องราวของเรา")}</h2>
        <iframe
          src="https://www.instagram.com/reel/DV99mPwCV-D/embed/"
          title={L("Watch the Story", "ดูเรื่องราวของเรา")}
          loading="lazy"
          allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"
          className={styles.video}
        />
      </section>

      <section className={reading.section}>
        <h2 className={reading.h2}>{L("9 Problems, 3 Tracks", "9 โจทย์, 3 แทร็ก")}</h2>
        <div className={`site-answers ${styles.answers}`}>
          {HEALTHCARE_TRACKS.map((track) => (
            <details key={track.name}>
              <summary>
                {track.name}
                <Plus aria-hidden="true" />
              </summary>
              <dl lang="en">
                {track.problems.map((problem) => (
                  <div key={problem.num}>
                    <dt>
                      {problem.num} {problem.title}
                    </dt>
                    <dd>{problem.brief}</dd>
                  </div>
                ))}
              </dl>
            </details>
          ))}
        </div>
        <Link href="/hackathon/challenge" className="site-link mt-4">
          {L("View Full Challenge Brief", "ดูโจทย์ทั้งหมด")}
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </section>

      <section className={reading.section}>
        <h2 className={reading.h2}>{L("Anyone Can Make an Impact", "ใครก็สร้างผลกระทบได้")}</h2>
        <CopyRows rows={SUPPORT.map((row) => ({ title: say(row.title), text: say(row.text) }))} />
      </section>

      <section className={reading.section}>
        <h2 className={reading.h2}>{say(JOINING[0].title)}</h2>
        <CopyLines lines={JOINING[0].text.map(say)} />
        <h2 className={`${reading.h2} mt-10`}>{say(JOINING[1].title)}</h2>
        <CopyLines lines={JOINING[1].text.map(say)} />
      </section>

      <section className={reading.section}>
        <h2 className={reading.h2}>Event Timeline</h2>
        <ol className={reading.rows} lang="en">
          {HEALTHCARE_TIMELINE.map((item) => (
            <li key={item.num} className={`${reading.row} ${reading.rowTop}`}>
              <span className={styles.date}>{item.date}</span>
              <span className={reading.rowBody}>
                <span className={reading.rowTitle}>{item.title}</span>
                <span className={reading.rowText}>{item.desc}</span>
              </span>
            </li>
          ))}
        </ol>
      </section>

      <section className={reading.section}>
        <h2 className={reading.h2}>{L("Beyond the Hackathon", "ไม่จบแค่การแข่งขัน")}</h2>
        <CopyRows rows={AFTER.map((row) => ({ title: say(row.title), text: say(row.text) }))} />
      </section>

      <section className={reading.section}>
        <h2 className={reading.h2}>{L("Organizations & Partners", "องค์กรและพาร์ทเนอร์")}</h2>
        <ul className={reading.rows}>
          {PARTNERS.map((partner) => (
            <li key={partner.name} className={reading.row}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={partner.src} alt="" loading="lazy" className={styles.partner} />
              <span className={reading.rowBody}>
                <span className={reading.rowTitle}>{partner.name}</span>
                <span className={reading.rowText}>{say(partner.text)}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className={reading.section}>
        <h2 className={reading.h2}>{L("Thank you to our sponsors", "ขอบคุณผู้สนับสนุน")}</h2>
        <div className={styles.sponsors}>
          {SPONSORS.map((sponsor) => (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img key={sponsor.alt} src={sponsor.src} alt={sponsor.alt} loading="lazy" decoding="async" />
          ))}
        </div>
      </section>
    </div>
  );
}

function CopyLines({ lines }: { lines: string[] }) {
  return (
    <ul className={reading.text}>
      {lines.map((line) => (
        <li key={line}>{line}</li>
      ))}
    </ul>
  );
}

function CopyRows({ rows }: { rows: { title: string; text: string }[] }) {
  return (
    <ul className={reading.rows}>
      {rows.map((row) => (
        <li key={row.title} className="py-[18px]">
          <h3 className={reading.rowTitle}>{row.title}</h3>
          <p className={reading.rowText}>{row.text}</p>
        </li>
      ))}
    </ul>
  );
}
