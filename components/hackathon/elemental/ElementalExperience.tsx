"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import Link from "next/link";
import { motion, useTransform } from "framer-motion";

import { BACKGROUND, EL_FONT, EL_GROUND } from "@/components/hackathon/poster/elemental/brand";
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";

import { BeginnerJourneySection } from "./BeginnerJourneySection";
import { deadlineLineTh } from "./countdown";
import styles from "./elemental-cinema.module.css";
import { ElementalHero } from "./ElementalHero";
import { ElementalTopBar } from "./ElementalTopBar";
import { ElementalPlacesShowcase } from "./ElementalPlacesShowcase";
import { JoinSection } from "./JoinSection";
import { JourneySteps } from "./JourneySteps";
import { ELEMENT_CHAPTERS, KEY_VISUAL_MEDIA } from "./media";
import { Arrow } from "./share/Arrow";
import { ElementalSoundProvider } from "./sound-context";
import { SponsorCredits } from "./SponsorSection";
import { StickyJoinBar } from "./StickyJoinBar";
import { TeaserScreening } from "./TeaserTheater";
import { trackCtaClick } from "./track";
import { useSectionScroll } from "./use-section-scroll";
import { useReducedMotionSafe } from "./use-reduced-motion";

function ClosingPoster({ joinHref, open }: { joinHref: string; open: boolean }) {
  const sectionRef = useRef<HTMLElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const reduceMotion = useReducedMotionSafe();
  // The poster sits at the bottom of the page: load nothing until it's near.
  const [nearViewport, setNearViewport] = useState(false);

  const scrollYProgress = useSectionScroll({
    target: sectionRef,
    offset: ["start end", "center center"],
  });
  const posterScale = useTransform(scrollYProgress, [0, 1], [0.93, 1]);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    const preloader = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setNearViewport(true);
          preloader.disconnect();
        }
      },
      { rootMargin: "400px 0px" }
    );
    preloader.observe(section);
    return () => preloader.disconnect();
  }, []);

  useEffect(() => {
    const section = sectionRef.current;
    const video = videoRef.current;
    if (!section || !video) return;
    if (reduceMotion) {
      video.pause();
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) video.play().catch(() => {});
        else video.pause();
      },
      { threshold: 0.2 }
    );
    observer.observe(section);
    return () => observer.disconnect();
  }, [reduceMotion]);

  // The loop is 4:5 and the box is now 4:5 on every screen, so the 4:5 still matches it.
  const posterSrc = KEY_VISUAL_MEDIA.poster;

  const handleKeyDown = (e: React.KeyboardEvent<HTMLVideoElement>) => {
    if (e.key === " " || e.key.toLowerCase() === "k") {
      e.preventDefault();
      const v = videoRef.current;
      if (!v) return;
      if (v.paused) v.play().catch(() => {});
      else v.pause();
    }
  };

  return (
    <section ref={sectionRef} className="flex flex-col items-center bg-[#0c0d0c] px-4 py-12">
      {/*
        Sized by width, never by height: at a fixed 82svh the 4:5 box was
        narrower than its height wanted on phones, and object-cover cut off
        the "Elemental / Hackathon" title. Now the title always shows.
        The window stops at row 1240 of the poster's 1350: the loop and the
        still have the old "5–7 ธ.ค." facts band baked into their bottom rows
        (from 1244), which contradicts facts.ts. Re-render both, then go back
        to aspect-[4/5] and max-w 82svh*0.8.
      */}
      <motion.div
        style={reduceMotion ? undefined : { scale: posterScale }}
        className="aspect-[1080/1240] w-full max-w-[calc(82svh*1080/1240)] overflow-hidden will-change-transform"
      >
        <video
          ref={videoRef}
          src={KEY_VISUAL_MEDIA.loop}
          poster={nearViewport ? posterSrc : undefined}
          muted
          loop
          playsInline
          preload={nearViewport ? "metadata" : "none"}
          tabIndex={0}
          aria-label="โปสเตอร์เคลื่อนไหว Elemental Hackathon กด Space หรือ K เพื่อหยุดหรือเล่น"
          onKeyDown={handleKeyDown}
          className="block aspect-[4/5] h-auto w-full object-contain"
        />
      </motion.div>

      <div className="mt-8 flex flex-col items-center text-center">
        {open ? (
          <>
            {/* The last decision point gets the hero's solid button, not a text link. */}
            <Link
              href={joinHref}
              data-cta="closing"
              data-cta-solid
              onClick={() => trackCtaClick("closing")}
              className="inline-flex min-h-12 items-center justify-center bg-[var(--cta)] px-8 text-[17px] font-semibold transition-colors duration-150 [@media(hover:hover)]:hover:bg-[var(--cta-pressed)] active:bg-[var(--cta-pressed)]"
              style={
                {
                  fontFamily: EL_FONT.body,
                  color: EL_GROUND.actionInk,
                  "--cta": EL_GROUND.action,
                  "--cta-pressed": EL_GROUND.actionPressed,
                } as CSSProperties
              }
            >
              สมัคร <Arrow weight="bold" className="ml-1.5" />
            </Link>
            <p className="mt-3 text-[15px]" style={{ fontFamily: EL_FONT.body, color: EL_GROUND.secondary }}>
              {deadlineLineTh()}
            </p>
          </>
        ) : (
          <span
            className="text-xl text-[#f3efe6]/40"
            style={{ fontFamily: EL_FONT.display, fontWeight: 300 }}
          >
            ปิดรับสมัครแล้ว
          </span>
        )}
      </div>
    </section>
  );
}

function ElementalExperienceInner({
  joinHref,
  open,
  fontClassName,
  shareLive = false,
}: {
  joinHref: string;
  open: boolean;
  fontClassName: string;
  /** Sharing and the team board are live (shareOpen()): link the board and the teacher page. */
  shareLive?: boolean;
}) {
  const [pastHero, setPastHero] = useState(false);
  const [factsUnderBar, setFactsUnderBar] = useState(false);
  const mainRef = useRef<HTMLElement>(null);
  const headerRef = useRef<HTMLElement>(null);
  const factsRef = useRef<HTMLDivElement>(null);

  // Sticky sections read the top bar's height from --el-header-h, so they pin under it.
  useEffect(() => {
    const main = mainRef.current;
    const header = headerRef.current;
    if (!main || !header) return;
    const observer = new ResizeObserver(() => {
      main.style.setProperty("--el-header-h", `${header.offsetHeight}px`);
    });
    observer.observe(header);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const onScroll = () => {
      setPastHero(window.scrollY > window.innerHeight * 0.95);
      // The top bar turns solid as soon as the dark fact strip reaches it, so its ink logo
      // and link never sit on the near-black strip. The sticky bar still waits for pastHero.
      const facts = factsRef.current;
      const header = headerRef.current;
      setFactsUnderBar(!!facts && !!header && facts.getBoundingClientRect().top <= header.offsetHeight);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // The board keeps the tracked link (?src=ig) the same way the sign-up does.
  const boardHref = `/hackathon/elemental/problems${joinHref.includes("?") ? joinHref.slice(joinHref.indexOf("?")) : ""}`;

  const credits = Array.from(
    new Set([`Key visual: ${BACKGROUND.credit}`, ...ELEMENT_CHAPTERS.map((c) => c.credit)])
  );

  return (
    <main ref={mainRef} className={`${fontClassName} ${styles.cinemaRoot} min-h-screen`}>
      {/* Global 35mm analog grain */}
      <div className={styles.filmGrain} aria-hidden="true" />

      {/* Minimal Header: ink on sky over hero, solid black + cream once past */}
      <ElementalTopBar
        ref={headerRef}
        tone={pastHero || factsUnderBar ? "ground" : "sky"}
        position="fixed"
        homeHref="#top"
        homeLabel={`${ELEMENTAL.series}: กลับขึ้นด้านบน`}
        right={
          // Desktop only. The wrapper carries the display toggle: .textLink sets display and
          // loads after Tailwind, so `hidden` on the link itself loses.
          <span className="hidden sm:inline-block">
            <Link href={boardHref} className={`${styles.textLink} text-[15px]`} style={{ fontFamily: EL_FONT.display, fontWeight: 300 }}>
              บอร์ดโจทย์
            </Link>
          </span>
        }
        join={{ href: joinHref, open }}
      />

      {/* ACT 1: THE VALLEY (STICKY PARALLAX HERO) */}
      <ElementalHero joinHref={joinHref} open={open} factsRef={factsRef} />

      {/* What a student does, in six steps, with the help for each (Big, 2026-11-26: students didn't know what to do). */}
      <JourneySteps boardHref={boardHref} joinHref={open ? joinHref : undefined} />

      {/* ACT 2: THE FIVE ELEMENTS (what problem I could pick) */}
      <ElementalPlacesShowcase joinHref={joinHref} open={open} />

      {/* After the five elements: every problem, and each problem owner's, on one board. */}
      <section className="flex flex-col items-center gap-5 bg-[#0c0d0c] px-5 py-16 sm:py-20">
        <Link
          href={boardHref}
          className={`${styles.textLink} text-[1.6rem] italic text-[#faf8f4] sm:text-[2rem]`}
          style={{ fontFamily: EL_FONT.display, fontWeight: 300 }}
        >
          ดูโจทย์ทั้งหมด <Arrow />
        </Link>
      </section>

      {/* ACT 3: THE SCREENING (why it matters; the page's sound switch lives here) */}
      <TeaserScreening joinHref={joinHref} open={open} />

      {/* ACT 4: BEGINNER PITCH, WORKSHOPS, MENTOR SUPPORT & SCHEDULE */}
      <BeginnerJourneySection />

      {/* ACT 5: JOIN (PAPER BREAK): the decision block, no glitch */}
      <JoinSection joinHref={joinHref} open={open} shareLive={shareLive} />

      {/* ACT 6: THE POSTER */}
      <ClosingPoster joinHref={joinHref} open={open} />

      {/* Footer with attribution. Below 640px the sign-up bar is fixed to the bottom: leave room for it under the credits. */}
      <footer
        className={`border-t border-[#f3efe6]/16 bg-[#0c0d0c] pt-12 text-sm text-[#e0dad0] ${
          open ? "pb-[calc(120px+env(safe-area-inset-bottom))] sm:pb-12" : "pb-12"
        }`}
      >
        <div className="mx-auto max-w-7xl px-5 sm:px-10">
          {/* The signed sponsors' credit (promised to RDCW, PR #391). The package pitch is on the sponsor page. */}
          <SponsorCredits className="mb-10" />

          <div
            className="flex flex-wrap items-center justify-between gap-4"
            style={{ fontFamily: "var(--font-bai-jamjuree), sans-serif" }}
          >
            <div className="flex flex-wrap gap-6">
              <Link href="/hackathon/past" className="underline underline-offset-4 hover:text-[#faf8f4]">
                ดู Hackathon ที่ผ่านมา
              </Link>
              <Link href="/hackathon/elemental/sponsor" className="underline underline-offset-4 hover:text-[#faf8f4]">
                ข้อมูลสำหรับผู้สนับสนุน
              </Link>
              {shareLive && (
                <Link href="/hackathon/elemental/teacher" className="underline underline-offset-4 hover:text-[#faf8f4]">
                  คุณครู: สร้างลิงก์แชร์
                </Link>
              )}
            </div>
            <span className="text-xs text-[#cfc9bd]" style={{ fontFamily: EL_FONT.mono }}>
              {ELEMENTAL.series} × PassionSeed · {ELEMENTAL.url}
            </span>
          </div>

          <p
            className="mt-8 text-[11px] leading-relaxed text-[#b8b2a6]"
            style={{ fontFamily: EL_FONT.mono }}
          >
            {credits.join(" · ")}
          </p>
        </div>
      </footer>

      {/* Phones: the sign-up, one thumb away once the hero has scrolled past. */}
      <StickyJoinBar joinHref={joinHref} open={open} show={pastHero} />
    </main>
  );
}

export function ElementalExperience({
  joinHref,
  open,
  fontClassName,
  shareLive = false,
}: {
  joinHref: string;
  open: boolean;
  fontClassName: string;
  shareLive?: boolean;
}) {
  return (
    <ElementalSoundProvider>
      <ElementalExperienceInner joinHref={joinHref} open={open} fontClassName={fontClassName} shareLive={shareLive} />
    </ElementalSoundProvider>
  );
}
