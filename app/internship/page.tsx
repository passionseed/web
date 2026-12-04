import type { Metadata } from "next";
import { Anton, Inter_Tight, Kanit } from "next/font/google";
import {
  INTERNSHIP_ABOUT,
  INTERNSHIP_LINE_HANDLE,
  INTERNSHIP_LINE_URL,
  INTERNSHIP_PROGRAMS,
  INTERNSHIP_QUESTS,
  INTERNSHIP_STATS,
  INTERNSHIP_STATS_NOTE,
  INTERNSHIP_TERMS,
  type InternshipQuest,
} from "@/lib/content/internship";
import styles from "./internship.module.css";

/* eslint-disable @next/next/no-img-element -- static art from /public/internship, served as-is (images are unoptimized site-wide) */

const anton = Anton({ weight: "400", subsets: ["latin"], variable: "--font-in-anton" });
const interTight = Inter_Tight({ weight: ["500", "600", "700", "800"], subsets: ["latin"], variable: "--font-in-inter" });
const kanit = Kanit({ weight: "600", subsets: ["thai", "latin"], variable: "--font-in-kanit" });

export const metadata: Metadata = {
  title: "Interns Wanted | Passion Seed BAScii Internship",
  description:
    "Passion Seed is looking for BAScii interns: Content & Marketing, Product / Software Dev, and Program / Community Ops. Pick a quest, get paid per quest. Apply on LINE @passionseed.",
  alternates: { canonical: "/internship" },
};

function LinePill({ size = "md" }: { size?: "sm" | "md" | "lg" }) {
  return <span className={`${styles.linePill} ${styles[`linePill_${size}`]}`}>LINE</span>;
}

function ApplyButton({ small = false }: { small?: boolean }) {
  return (
    <a className={`${styles.btn} ${small ? styles.btnSmall : ""}`} href={INTERNSHIP_LINE_URL} target="_blank" rel="noopener noreferrer">
      {!small && <LinePill size="sm" />}
      <span>Apply on LINE</span>
    </a>
  );
}

function Quest({ quest }: { quest: InternshipQuest }) {
  return (
    <article className={styles.quest} id={`quest-${quest.id}`}>
      <div className={styles.qart}>
        <img className={styles.scene} src={quest.image} alt={quest.imageAlt} width={1080} height={660} loading="lazy" />
      </div>
      <div className={styles.qbody}>
        <div className={styles.qn}>Quest {quest.id}</div>
        <h3>{quest.title}</h3>
        <p className={styles.one}>{quest.oneLiner}</p>
        <h4>Why this role matters</h4>
        <p className={styles.why}>{quest.why}</p>
        <h4>What you’ll do</h4>
        <ul>
          {quest.tasks.map((task) => (
            <li key={task}>{task}</li>
          ))}
        </ul>
        <p className={styles.qnote}>Each task is a quest, and you’re paid per quest.</p>
      </div>
      <div className={styles.qfoot}>
        <p className={styles.need}>
          <b>You should</b> {quest.need}
        </p>
        <ApplyButton />
      </div>
    </article>
  );
}

function PerkCard() {
  return (
    <div className={styles.perkWrap}>
      <div className={styles.perk}>
        <div className={styles.perkCard}>
          <span className={styles.perkRays} aria-hidden="true" />
          <span className={styles.perkShine} aria-hidden="true" />
          <img className={styles.perkMark} src="/internship/claude-mark.svg" alt="Claude logo" width={96} height={96} />
          <div className={styles.perkText}>
            <div className={styles.perkSmall}>We provide</div>
            <div className={styles.perkWord}>Claude</div>
            <div className={styles.perkSmall}>subscriptions</div>
          </div>
        </div>
        <div className={styles.perkTag}>★ Perk unlocked</div>
      </div>
    </div>
  );
}

export default function InternshipPage() {
  return (
    <main className={`${styles.page} ${anton.variable} ${interTight.variable} ${kanit.variable}`}>
      <section className={styles.hero}>
        <img className={styles.sky} src="/internship/hero-sky.webp" alt="" width={2400} height={1080} fetchPriority="high" />
        <div className={styles.scrim} aria-hidden="true" />
        <div className={styles.topbar}>
          <ApplyButton small />
        </div>
        <div className={`${styles.wrap} ${styles.heroIn}`}>
          <div className={styles.lock}>
            <img className={styles.wordmark} src="/passionseed-wordmark.svg" alt="Passion Seed" width={1299} height={223} />
            <h1 className={styles.title}>
              <span className={styles.interns}>Interns</span>
              <span className={styles.wanted}>Wanted</span>
            </h1>
            <div className={styles.pills}>
              <span className={`${styles.pill} ${styles.pillThai}`} lang="th">
                รับสมัครเด็กฝึกงาน
              </span>
              <span className={`${styles.pill} ${styles.pillDark}`}>BAScii Internship</span>
            </div>
            <div className={styles.ctas}>
              <ApplyButton />
              <a className={styles.ghost} href="#quests">
                See the quests ↓
              </a>
            </div>
          </div>
          <img className={styles.seed} src="/internship/seed-happy.svg" alt="Seed, the Passion Seed flame mascot, smiling" width={768} height={826} />
        </div>
      </section>

      <section className={styles.paper}>
        <div className={`${styles.wrap} ${styles.about}`}>
          <div className={styles.aboutCol}>
            <div className={styles.lbl}>About Passion Seed</div>
            <h2 className={styles.sec}>{INTERNSHIP_ABOUT.heading}</h2>
            <p>
              <b>Why we exist:</b> {INTERNSHIP_ABOUT.why}
            </p>
            <p>
              <b>Mission:</b> {INTERNSHIP_ABOUT.mission}
            </p>
            <p>
              Our main program is <b>SHIFT</b>, {INTERNSHIP_ABOUT.shift}
            </p>
            <div className={styles.facts}>{INTERNSHIP_ABOUT.facts}</div>
          </div>
          <div className={styles.stats}>
            {INTERNSHIP_STATS.map((stat) => (
              <div className={styles.stat} key={stat.value}>
                <div className={styles.statValue}>{stat.value}</div>
                <div className={styles.statLabel}>{stat.label}</div>
              </div>
            ))}
            <p className={styles.statsNote}>{INTERNSHIP_STATS_NOTE}</p>
          </div>
        </div>
      </section>

      <section className={styles.paper} id="quests">
        <div className={styles.wrap}>
          <div className={styles.lbl}>Open roles · pick a quest</div>
          <h2 className={styles.sec}>Three quests. Pick yours.</h2>
          <div className={styles.terms}>
            {INTERNSHIP_TERMS.map((term) => (
              <span key={term}>{term}</span>
            ))}
          </div>
          <div className={styles.quests}>
            {INTERNSHIP_QUESTS.map((quest) => (
              <Quest quest={quest} key={quest.id} />
            ))}
          </div>
        </div>
      </section>

      <section className={styles.paper}>
        <div className={styles.wrap}>
          <div className={styles.lbl}>Our programs</div>
          <div className={styles.programs}>
            {INTERNSHIP_PROGRAMS.map((program) => (
              <div className={styles.program} key={program.title}>
                <h4>{program.title}</h4>
                <p>{program.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className={styles.dark}>
        <div className={`${styles.wrap} ${styles.payRow}`}>
          <div>
            <div className={styles.lab}>How it works</div>
            <p className={styles.pay}>
              Pick a quest.
              <br />
              <span className={styles.gold}>Get paid</span> per quest.
            </p>
          </div>
          <PerkCard />
        </div>
      </section>

      <section className={`${styles.dark} ${styles.applySection}`} id="apply">
        <div className={`${styles.wrap} ${styles.applyRow}`}>
          <div>
            <div className={styles.lab}>Apply on LINE</div>
            <a className={styles.handleLink} href={INTERNSHIP_LINE_URL} target="_blank" rel="noopener noreferrer">
              <LinePill size="lg" />
              <span className={styles.handle}>{INTERNSHIP_LINE_HANDLE}</span>
            </a>
            <p className={styles.hint}>Message us on LINE to apply.</p>
          </div>
          <div className={styles.qrBox}>
            <div className={styles.orScan}>or scan</div>
            <img className={styles.qr} src="/internship/line-qr.svg" alt="QR code that opens LINE @passionseed" width={176} height={176} />
          </div>
        </div>
      </section>

      <footer className={`${styles.wrap} ${styles.foot}`}>
        <span>Passion Seed</span>
        <a href="https://www.passionseed.org">passionseed.org</a>
      </footer>
    </main>
  );
}
