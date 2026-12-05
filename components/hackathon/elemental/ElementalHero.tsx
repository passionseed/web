"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode, type Ref } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion, useTransform } from "framer-motion";

import { EL, EL_FONT, EL_GROUND } from "@/components/hackathon/poster/elemental/brand";
import { ELEMENTAL, prizeTotal, thaiDayRange } from "@/components/hackathon/poster/elemental/facts";

import { deadlineLineTh } from "./countdown";
import { GlyphTitle } from "./GlyphTitle";
import { KEY_VISUAL_MEDIA } from "./media";
import { hackingLineTh, PARTICIPANT_HOME_PATH, PARTICIPANT_SIGNIN_LABEL, useTeamsHacking } from "./ParticipantEntry";
import { Arrow } from "./share/Arrow";
import { trackCtaClick } from "./track";
import { useRegistrationCountdown } from "./use-countdown";
import { useSectionScroll } from "./use-section-scroll";
import { useReducedMotionSafe } from "./use-reduced-motion";

export function ElementalHero({
  joinHref,
  open,
  factsRef,
}: {
  joinHref: string;
  open: boolean;
  /** The fact strip, so the top bar can turn solid when the strip scrolls under it. */
  factsRef?: Ref<HTMLDivElement>;
}) {
  const runwayRef = useRef<HTMLElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const reduceMotion = useReducedMotionSafe();
  const [corrupted, setCorrupted] = useState(false);

  const scrollYProgress = useSectionScroll({
    target: runwayRef,
    offset: ["start start", "end start"],
  });

  // Apple-style depth parallax as you leave the valley
  const valleyScale = useTransform(scrollYProgress, [0, 1], [1, 1.1]);
  const valleyY = useTransform(scrollYProgress, [0, 1], ["0%", "8%"]);
  const titleY = useTransform(scrollYProgress, [0, 1], ["0%", "-38%"]);
  const titleOpacity = useTransform(scrollYProgress, [0, 0.72], [1, 0]);

  // Beat 1 (0–600ms): pristine calm valley still.
  // Beat 2 (600ms+): corruption arrives as the scene loop crossfades in.
  useEffect(() => {
    if (reduceMotion) return;
    const timer = window.setTimeout(() => {
      setCorrupted(true);
      videoRef.current?.play().catch(() => {});
    }, 600);
    return () => window.clearTimeout(timer);
  }, [reduceMotion]);

  // Once it has started, the loop plays only while the hero is on screen, not for the rest of the page.
  useEffect(() => {
    const section = runwayRef.current;
    const video = videoRef.current;
    if (reduceMotion || !corrupted || !section || !video) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) video.play().catch(() => {});
      else video.pause();
    });
    observer.observe(section);
    return () => observer.disconnect();
  }, [reduceMotion, corrupted]);

  const handleVideoKeyDown = (e: React.KeyboardEvent<HTMLVideoElement>) => {
    if (e.key === " " || e.key.toLowerCase() === "k") {
      e.preventDefault();
      const v = videoRef.current;
      if (!v) return;
      if (v.paused) v.play().catch(() => {});
      else v.pause();
    }
  };

  return (
    <section ref={runwayRef} id="top" className="relative h-[130svh] w-full" style={{ backgroundColor: "#0c0d0c" }}>
      {/*
        At least one screen tall. On short phones (375x667) the facts run a little
        past the fold into the scroll runway instead of shrinking the type.
      */}
      <div className="sticky top-0 flex min-h-[100svh] flex-col justify-between overflow-hidden">
        {/* Full-bleed valley with scroll parallax */}
        <motion.div
          className="absolute inset-0 will-change-transform"
          style={reduceMotion ? undefined : { scale: valleyScale, y: valleyY }}
        >
          <Image
            src={KEY_VISUAL_MEDIA.scenePoster}
            alt="หุบเขาริมแม่น้ำที่สงบก่อนถูกทำลาย"
            fill
            priority
            sizes="100vw"
            className="object-cover object-[50%_40%] md:object-[60%_35%]"
          />

          {!reduceMotion && (
            <video
              ref={videoRef}
              src={KEY_VISUAL_MEDIA.sceneLoop}
              muted
              loop
              playsInline
              // Nothing downloads before the 600ms beat, or on the server render a reduced-motion reader gets.
              preload={corrupted ? "auto" : "none"}
              tabIndex={0}
              aria-label="ภาพเคลื่อนไหวหุบเขา Elemental Hackathon กด Space หรือ K เพื่อหยุดหรือเล่น"
              onKeyDown={handleVideoKeyDown}
              className={`absolute inset-0 h-full w-full object-cover object-[50%_40%] transition-opacity duration-500 md:object-[60%_35%] ${
                corrupted ? "opacity-100" : "opacity-0"
              }`}
            />
          )}
        </motion.div>

        {/* Ink title sitting directly on the pale blue sky, rising in parallax on scroll */}
        <motion.div
          style={reduceMotion ? undefined : { y: titleY, opacity: titleOpacity }}
          className="relative z-10 mx-auto w-full max-w-7xl px-5 pt-[12svh] will-change-transform sm:px-10 sm:pt-[10svh]"
        >
          {/* Sized by height too, so on short screens the title stays above the smoke. */}
          <h1 style={{ fontFamily: EL_FONT.display, color: EL.ink, lineHeight: 0.92 }}>
            <span
              className="block"
              style={
                {
                  fontSize: "clamp(62px, min(13vw, 15svh), 9.5rem)",
                  fontWeight: 200,
                  letterSpacing: "-0.01em",
                } as CSSProperties
              }
            >
              {/* GlyphTitle's default lift is measured for this line-height (0.92). */}
              <GlyphTitle />
            </span>
            <span
              className="block italic tracking-tight"
              style={{ fontSize: "clamp(3.6rem, min(11.4vw, 13.2svh), 8.4rem)", fontWeight: 300 }}
            >
              Hackathon
            </span>
          </h1>

          <HeroIntro />
        </motion.div>

        <div ref={factsRef} className="relative z-10 w-full">
          <HeroFacts joinHref={joinHref} open={open} />
        </div>
      </div>
    </section>
  );
}

/** EL.cream at 92%: solid enough that the moving pixel smoke doesn't read through the Thai marks. */
const SCRIM = "rgba(243,239,230,0.92)";

/**
 * What it is, in the reader's language, right under the title: the poster's
 * line, then one plain sentence (Angpao's CampHub description). Ink on a
 * solid pale scrim so it stays readable over the sky and smoke.
 */
function HeroIntro() {
  return (
    <div className="mt-5 max-w-xl px-4 py-3 sm:mt-7 sm:px-5 sm:py-4" style={{ backgroundColor: SCRIM, color: EL.ink }}>
      <p className="text-[20px] sm:text-[22px]" style={{ fontFamily: EL_FONT.display, fontWeight: 300, lineHeight: 1.3 }}>
        {ELEMENTAL.taglineTh.map((half, i) => (
          <span key={half} className="inline-block">
            {half}
            {i < ELEMENTAL.taglineTh.length - 1 ? " " : ""}
          </span>
        ))}
      </p>
      <p className="mt-2 text-[16px]" style={{ fontFamily: EL_FONT.body, lineHeight: 1.6 }}>
        แฮกกาธอนออนไลน์สำหรับ {ELEMENTAL.gradesTh} เลือกปัญหาสิ่งแวดล้อมจาก {ELEMENTAL.elements.length} ธาตุ มือใหม่แข่งได้ มีเวิร์กช็อปและห้องถามตอบ
      </p>
    </div>
  );
}

/** A poster tag: mono brackets around a Thai label in the body font (Space Mono has no Thai). */
function FactTag({ children }: { children: string }) {
  return (
    <p className="text-[13px]" style={{ fontFamily: EL_FONT.body, color: EL_GROUND.secondary }}>
      <span style={{ fontFamily: EL_FONT.mono, opacity: 0.7 }}>[ </span>
      {children}
      <span style={{ fontFamily: EL_FONT.mono, opacity: 0.7 }}> ]</span>
    </p>
  );
}

function Fact({ tag, value, sub, className }: { tag: string; value: ReactNode; sub: ReactNode; className: string }) {
  return (
    <div className={`px-5 py-3.5 sm:px-8 sm:py-5 ${className}`}>
      <FactTag>{tag}</FactTag>
      <p className="mt-1 text-[20px] sm:text-2xl" style={{ fontFamily: EL_FONT.display, fontWeight: 300, color: EL_GROUND.number }}>
        {value}
      </p>
      <p className="mt-0.5 text-[14px] leading-[1.45]" style={{ fontFamily: EL_FONT.body, color: EL_GROUND.secondary }}>
        {sub}
      </p>
    </div>
  );
}

/**
 * "ออนไลน์ + Demo Day ที่จุฬาฯ" with its last part kept on one line, so a
 * narrow column never leaves "จุฬาฯ" alone on the next line.
 */
function KeepLastTogether({ text }: { text: string }) {
  const cut = text.lastIndexOf(" + ");
  if (cut < 0) return <span className="whitespace-nowrap">{text}</span>;
  return (
    <>
      {text.slice(0, cut + 3)}
      <span className="whitespace-nowrap">{text.slice(cut + 3)}</span>
    </>
  );
}

/**
 * The quiet strip at the bottom, as on the poster: when, who, how much, the
 * prize, then the deadline and the one solid sign-up button. Every value
 * comes from ELEMENTAL (facts.ts).
 */
function HeroFacts({ joinHref, open }: { joinHref: string; open: boolean }) {
  const rule = `1px solid ${EL_GROUND.rule}`;
  return (
    <div className="w-full" style={{ backgroundColor: EL_GROUND.bar, borderTop: rule, "--hero-rule": EL_GROUND.rule } as CSSProperties}>
      <div className="mx-auto grid max-w-7xl grid-cols-2 md:grid-cols-4">
        <Fact
          tag="วันแข่ง"
          value={thaiDayRange()}
          sub={<KeepLastTogether text={ELEMENTAL.formatShortTh} />}
          className="border-b border-r border-[color:var(--hero-rule)] md:border-b-0"
        />
        <Fact
          tag="ใครสมัครได้"
          value={ELEMENTAL.gradesTh}
          sub="มาคนเดียวได้ เราหาทีมให้"
          className="border-b border-[color:var(--hero-rule)] md:border-b-0 md:border-r"
        />
        <Fact
          tag="ค่าสมัคร"
          value={`฿${ELEMENTAL.groupPriceBaht} / คน`}
          sub={
            <>
              มากับเพื่อน · <span className="whitespace-nowrap">คนเดียว ฿{ELEMENTAL.priceBaht}</span>
            </>
          }
          className="border-r border-[color:var(--hero-rule)]"
        />
        <Fact tag="รางวัลรวม" value={`${prizeTotal()} บาท`} sub="มือใหม่แข่งได้ มีเวิร์กช็อปและห้องถามตอบ" className="" />
      </div>
      <div style={{ borderTop: rule }}>
        <HeroDeadline joinHref={joinHref} open={open} />
      </div>
    </div>
  );
}

/** Sign-up closed: how many teams are hacking, and the participants' way in. */
function HeroParticipants() {
  const teams = useTeamsHacking();
  return (
    <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-3 sm:px-8 sm:py-4">
      <div className="min-w-0" style={{ fontFamily: EL_FONT.body }}>
        <p className="text-[15px] sm:text-[16px]" style={{ color: EL_GROUND.text }}>
          {hackingLineTh(teams)}
        </p>
        <p className="text-[14px]" style={{ color: EL_GROUND.secondary }}>
          {teams ? "ปิดรับสมัครแล้ว" : "ผู้เข้าร่วมเข้าหน้าหลักได้ที่นี่"}
        </p>
      </div>
      <Link
        href={PARTICIPANT_HOME_PATH}
        data-cta="hero-participant"
        className="inline-flex min-h-12 shrink-0 items-center justify-center bg-[var(--hero-cta)] px-6 text-[17px] font-semibold transition-colors duration-150 [@media(hover:hover)]:hover:bg-[var(--hero-cta-pressed)] active:bg-[var(--hero-cta-pressed)]"
        style={
          {
            fontFamily: EL_FONT.body,
            color: EL_GROUND.actionInk,
            "--hero-cta": EL_GROUND.action,
            "--hero-cta-pressed": EL_GROUND.actionPressed,
          } as CSSProperties
        }
      >
        {PARTICIPANT_SIGNIN_LABEL} <Arrow weight="bold" className="ml-1.5" />
      </Link>
    </div>
  );
}

/** "ปิดรับสมัคร ศ. 4 ธ.ค. 23:59", the live count (filled in after mount), and the solid button. */
function HeroDeadline({ joinHref, open }: { joinHref: string; open: boolean }) {
  const countdown = useRegistrationCountdown();

  if (!open) return <HeroParticipants />;

  return (
    <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-3 sm:px-8 sm:py-4">
      <div className="min-w-0" style={{ fontFamily: EL_FONT.body }}>
        <p className="text-[15px] sm:text-[16px]" style={{ color: EL_GROUND.text }}>
          {deadlineLineTh()}
        </p>
        {/* Reserve the line so the row doesn't jump when the count arrives. */}
        <p className="min-h-[1.4em] text-[14px]" style={{ color: EL_GROUND.action }}>
          {countdown ?? ""}
        </p>
      </div>
      <Link
        href={joinHref}
        data-cta="hero"
        data-cta-solid
        onClick={() => trackCtaClick("hero")}
        className="inline-flex min-h-12 shrink-0 items-center justify-center bg-[var(--hero-cta)] px-6 text-[17px] font-semibold transition-colors duration-150 [@media(hover:hover)]:hover:bg-[var(--hero-cta-pressed)] active:bg-[var(--hero-cta-pressed)]"
        style={
          {
            fontFamily: EL_FONT.body,
            color: EL_GROUND.actionInk,
            "--hero-cta": EL_GROUND.action,
            "--hero-cta-pressed": EL_GROUND.actionPressed,
          } as CSSProperties
        }
      >
        สมัคร <Arrow weight="bold" className="ml-1.5" />
      </Link>
    </div>
  );
}

