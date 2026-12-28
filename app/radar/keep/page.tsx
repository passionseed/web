import Link from "next/link";
import { ArrowRight, Compass, Lock, Route, Sparkles } from "lucide-react";

import { BackLink } from "@/components/site/BackLink";
import { SiteChrome } from "@/components/site/SiteChrome";
import styles from "@/components/site/reading.module.css";

const promises = [
  {
    icon: Compass,
    title: "Your answers become a compass",
    body: "We keep the fields you leaned toward, the ones you skipped, and the reasons you gave so the next visit starts smarter.",
  },
  {
    icon: Route,
    title: "You get concrete next steps",
    body: "Career Radar can turn interest signals into maps, workshops, projects, and people to learn from instead of another generic list.",
  },
  {
    icon: Sparkles,
    title: "The experience keeps adapting",
    body: "As you explore more fields, your profile gets clearer. PassionSeed can show better paths for your goals, not everyone else's.",
  },
  {
    icon: Lock,
    title: "No pressure",
    body: "Anonymous exploration still works. Signing up only makes your Radar durable across devices and future sessions.",
  },
];

export const dynamic = "force-dynamic";

export default async function KeepRadarPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;
  const returnTo = next?.startsWith("/radar/") ? next : "/radar";
  const loginHref = `/login?next=${encodeURIComponent(returnTo)}`;

  return (
    <SiteChrome src="radar" stars>
      <div className={styles.page} lang="en">
        <BackLink href={returnTo}>Back to Radar</BackLink>
        <h1 className={`${styles.title} ${styles.titleLong}`}>Save the signal before it turns back into noise.</h1>
        <p className={styles.lede}>
          The useful part is not one answer. It is the pattern across what
          feels exciting, what feels wrong, and what you want to try next.
          An account keeps that pattern alive.
        </p>
        <div className={styles.actions}>
          <Link href={loginHref} className="site-button">
            Save my Radar <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          <Link href={returnTo} className="site-button-ghost">
            Keep exploring anonymously
          </Link>
        </div>

        <ul className={`${styles.rows} ${styles.section}`}>
          {promises.map(({ icon: Icon, title, body }) => (
            <li key={title}>
              <div className={`${styles.row} ${styles.rowTop}`}>
                <Icon className={styles.arrow} aria-hidden="true" />
                <div className={styles.rowBody}>
                  <h2 className={styles.rowTitle}>{title}</h2>
                  <p className={styles.rowText}>{body}</p>
                </div>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </SiteChrome>
  );
}
