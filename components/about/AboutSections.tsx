import Link from "next/link";
import type { ReactNode } from "react";

import { DEMO_DAY_PHOTOS, demoDayPhotoUrl } from "@/components/hackathon/elemental/gallery/demo-day-photos";
import {
  ABOUT_CHOOSE,
  ABOUT_ENGLISH,
  ABOUT_HERO,
  ABOUT_MACHINE,
  ABOUT_REALITY,
  ABOUT_ROOM,
  ABOUT_TRAIL,
} from "@/lib/content/about";
import { SHIFT_PAYMENT } from "@/lib/content/shift-cohort";
import { AboutTrail } from "./AboutTrail";
import { GroupChat } from "./GroupChat";
import { MentorBall } from "./MentorBall";
import { Phrases } from "./Phrases";
import { PortfolioMachine } from "./PortfolioMachine";
import { RealityDesk } from "./RealityDesk";

/** Who we are: the team itself, then what we believe and what we do. */
export function AboutHero() {
  const photo = DEMO_DAY_PHOTOS.find((p) => p.id === ABOUT_HERO.photoId);
  return (
    <section className="site-first site-wrap">
      {photo && (
        // eslint-disable-next-line @next/next/no-img-element -- already sized WebP on our CDN
        <img
          src={demoDayPhotoUrl(photo.id)}
          srcSet={`${demoDayPhotoUrl(photo.id, "small")} ${Math.round(photo.width / 2)}w, ${demoDayPhotoUrl(photo.id)} ${photo.width}w`}
          sizes="(min-width: 1024px) 660px, 130vw"
          width={photo.width}
          height={photo.height}
          alt={photo.alt}
          fetchPriority="high"
          className="about-team"
        />
      )}
      <div className="site-first-copy">
        <h1 className="site-first-title about-title">
          <Phrases text={ABOUT_HERO.title[0]} />
          <br />
          <Phrases text={ABOUT_HERO.title[1]} />
        </h1>
        <p className="site-first-line">{ABOUT_HERO.lede}</p>
      </div>
    </section>
  );
}

export function AboutMachine() {
  return (
    <section className="about-section">
      <h2 className="site-h2">
        <Phrases text={ABOUT_MACHINE.heading} />
      </h2>
      <div className="mt-8">
        <PortfolioMachine copy={ABOUT_MACHINE} />
      </div>
    </section>
  );
}

/** One belief: its name on one side, the toy that explains it on the other, sides alternating. */
function Belief({ title, flip, children }: { title: string; flip?: boolean; children: ReactNode }) {
  return (
    <section className="about-section grid gap-8 lg:grid-cols-2 lg:items-center lg:gap-14">
      <h2 className={`site-h2 ${flip ? "lg:order-2" : ""}`}>{title}</h2>
      <div>{children}</div>
    </section>
  );
}

export function AboutBeliefs() {
  return (
    <>
      <Belief title={ABOUT_CHOOSE.title}>
        <MentorBall copy={ABOUT_CHOOSE} />
      </Belief>
      <Belief title={ABOUT_REALITY.title} flip>
        <RealityDesk copy={ABOUT_REALITY} />
      </Belief>
      <Belief title={ABOUT_ROOM.title}>
        <GroupChat copy={ABOUT_ROOM} />
      </Belief>
    </>
  );
}

export function AboutTrailSection() {
  return (
    <section className="about-section">
      <h2 className="site-h2">{ABOUT_TRAIL.heading}</h2>
      <div className="mt-10">
        <AboutTrail steps={ABOUT_TRAIL.steps} stamp={ABOUT_TRAIL.stamp} lines={ABOUT_TRAIL.lines} />
      </div>
    </section>
  );
}

export function AboutEnglish() {
  return (
    <section lang="en" className="about-section">
      <h2 className="site-h2">{ABOUT_ENGLISH.heading}</h2>
      <p className="site-first-line max-w-2xl">{ABOUT_ENGLISH.body}</p>
      <p className="mt-4">{ABOUT_ENGLISH.contact}</p>
      <p className="mt-1 flex flex-wrap gap-x-6">
        <Link href="/contact" className="site-link">
          Contact
        </Link>
        <a href={SHIFT_PAYMENT.lineUrl} target="_blank" rel="noopener noreferrer" className="site-link">
          LINE {SHIFT_PAYMENT.lineId}
        </a>
      </p>
    </section>
  );
}
