"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { motion, useTransform } from "framer-motion";

import { EL, EL_FONT, EL_GROUND } from "@/components/hackathon/poster/elemental/brand";
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";

import styles from "./elemental-cinema.module.css";
import { TEASER_4X5_START_S, TEASER_MEDIA } from "./media";
import { Arrow } from "./share/Arrow";
import { useElementalSound } from "./sound-context";
import { trackCtaClick } from "./track";
import { useSectionScroll } from "./use-section-scroll";
import { useReducedMotionSafe } from "./use-reduced-motion";

const VIDEO_ID = "teaser";

/**
 * The page's one sound switch, beside the only video with sound. It used to
 * be a fixed pill in the corner, over the text and the thumb zone; now it
 * sits under the teaser, in the flow. Same labels as before, 44px tall.
 */
function SoundToggle() {
  const { soundOn, audioUnlocked, toggleSound } = useElementalSound();
  const label = !soundOn ? "เสียง ปิด" : audioUnlocked ? "เสียง เปิด" : "แตะเพื่อเปิดเสียง";
  return (
    <button
      type="button"
      onClick={toggleSound}
      // The visible label is the name (no aria-label), and it is "pressed" only when sound really plays.
      aria-pressed={soundOn && audioUnlocked}
      className="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center border bg-transparent px-3 text-[14px] transition-opacity hover:opacity-100"
      style={{ fontFamily: EL_FONT.body, color: EL_GROUND.secondary, borderColor: EL_GROUND.rule }}
    >
      {label}
    </button>
  );
}

export function TeaserScreening({ joinHref, open }: { joinHref: string; open: boolean }) {
  const sectionRef = useRef<HTMLElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const reduceMotion = useReducedMotionSafe();
  const {
    soundOn,
    audioUnlocked,
    activeAudioId,
    markAudioUnlocked,
    activateVideoWithSound,
    reportVisibility,
  } = useElementalSound();

  const [isPortraitScreen, setIsPortraitScreen] = useState(false);
  const [nearViewport, setNearViewport] = useState(false);
  // Only stops a sound change from restarting a finished teaser; the CTA no longer waits for it.
  const [ended, setEnded] = useState(false);
  const hasPlayedInViewRef = useRef(false);

  const scrollYProgress = useSectionScroll({
    target: sectionRef,
    offset: ["start end", "end start"],
  });

  // Apple-style entrance scale + counter-parallax headline
  const videoScale = useTransform(scrollYProgress, [0, 0.35, 0.72, 1], [0.92, 1, 1, 0.96]);
  const copyY = useTransform(scrollYProgress, [0.1, 0.9], [72, -72]);

  useEffect(() => {
    const mq = window.matchMedia("(max-aspect-ratio: 3/4)");
    setIsPortraitScreen(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setIsPortraitScreen(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const videoSrc = isPortraitScreen ? TEASER_MEDIA.video9x16 : TEASER_MEDIA.video4x5;
  const posterSrc = isPortraitScreen ? TEASER_MEDIA.poster9x16 : TEASER_MEDIA.poster4x5;
  // Start past the 4:5 file's black opening so the teaser plays straight onto picture.
  const startAt = isPortraitScreen ? 0 : TEASER_4X5_START_S;

  // Lazy loading: nothing until the teaser is about half a screen away, then
  // only the poster and the video's header. The 5 to 8 MB video itself streams
  // when it starts playing (55% in view), so visitors who never reach it
  // download none of it.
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

  // Sync mute state with global default-on sound winner + browser gesture unlock
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const shouldPlayAudible = soundOn && audioUnlocked && activeAudioId === VIDEO_ID;
    video.muted = !shouldPlayAudible;
    if (shouldPlayAudible && hasPlayedInViewRef.current && video.paused && !ended) {
      video.play().catch(() => {
        video.muted = true;
        video.play().catch(() => {});
      });
    }
  }, [soundOn, audioUnlocked, activeAudioId, ended]);

  // Play from 0 when >=55% in view; attempt unmuted first (default sound ON), fall back to muted until first gesture.
  useEffect(() => {
    const section = sectionRef.current;
    const video = videoRef.current;
    if (!section || !video) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        reportVisibility(VIDEO_ID, entry.intersectionRatio);
        if (reduceMotion) return;

        if (entry.intersectionRatio >= 0.55 && !hasPlayedInViewRef.current) {
          hasPlayedInViewRef.current = true;
          setEnded(false);
          video.currentTime = startAt;
          video.muted = !soundOn;
          video
            .play()
            .then(() => {
              if (!video.muted) markAudioUnlocked();
            })
            .catch(() => {
              video.muted = true;
              video.play().catch(() => {});
            });
        } else if (entry.intersectionRatio === 0) {
          video.pause();
          video.currentTime = startAt;
          hasPlayedInViewRef.current = false;
          setEnded(false);
        }
      },
      { threshold: [0, 0.2, 0.4, 0.55, 0.8] }
    );

    observer.observe(section);
    return () => {
      observer.disconnect();
      reportVisibility(VIDEO_ID, 0);
    };
  }, [reduceMotion, reportVisibility, soundOn, markAudioUnlocked, videoSrc, startAt]);

  const handleVideoClick = () => {
    const video = videoRef.current;
    if (!video) return;
    activateVideoWithSound(VIDEO_ID);
    setEnded(false);
    video.muted = false;
    video.currentTime = startAt;
    video.play().catch(() => {
      video.muted = true;
      video.play().catch(() => {});
    });
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLVideoElement>) => {
    if (e.key === " " || e.key.toLowerCase() === "k") {
      e.preventDefault();
      const video = videoRef.current;
      if (!video) return;
      if (video.paused) video.play().catch(() => {});
      else video.pause();
    }
  };

  return (
    <section
      ref={sectionRef}
      id="teaser"
      className="relative flex min-h-[115svh] w-full flex-col justify-center overflow-hidden bg-[#0c0d0c] py-8 md:py-0"
    >
      <div className="relative flex w-full flex-col md:flex-row md:items-center">
        {/* Sharp full-height video column with gentle Apple scale reveal */}
        <motion.div
          style={reduceMotion ? undefined : { scale: videoScale }}
          className={`will-change-transform ${isPortraitScreen ? "w-full" : "relative md:ml-[8vw]"}`}
        >
          <video
            key={videoSrc}
            ref={videoRef}
            src={startAt ? `${videoSrc}#t=${startAt}` : videoSrc}
            poster={nearViewport ? posterSrc : undefined}
            muted={!soundOn}
            playsInline
            preload={nearViewport ? "metadata" : "none"}
            tabIndex={0}
            aria-label="ทีเซอร์ Elemental Hackathon คลิกเพื่อเล่นใหม่พร้อมเสียง กด Space หรือ K เพื่อหยุด"
            onClick={handleVideoClick}
            onKeyDown={handleKeyDown}
            onEnded={() => setEnded(true)}
            className={
              isPortraitScreen
                ? // Capped at 70% of the screen, at the reel's own 9:16, so the CTA and the line below stay in reach.
                  "mx-auto block aspect-[9/16] h-[70svh] w-auto max-w-full cursor-pointer object-cover"
                : `${styles.mediaColumn} cursor-pointer`
            }
          />

          {/* Under the column, from the start: the CTA and the sound switch. */}
          <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-6 md:px-0">
            {open ? (
              <Link
                href={joinHref}
                data-cta="teaser"
                onClick={() => trackCtaClick("teaser")}
                className="inline-flex min-h-11 items-center text-2xl italic"
                style={{ fontFamily: EL_FONT.display, fontWeight: 300, color: EL.flameCore }}
              >
                <span className={styles.textLink}>
                  สมัคร <Arrow />
                </span>
              </Link>
            ) : (
              <span />
            )}
            <SoundToggle />
          </div>
        </motion.div>

        {/* Counter-parallax editorial hook beside the full teaser (crisp contrast on solid black) */}
        <motion.div
          style={reduceMotion ? undefined : { y: copyY }}
          className="pointer-events-none z-10 px-5 py-10 will-change-transform md:ml-10 md:px-0 md:pr-10 md:py-0 lg:ml-14"
        >
          <h2
            className="text-[#faf8f4]"
            style={{
              fontFamily: EL_FONT.display,
              fontSize: "clamp(2.2rem, 4.4vw, 4.4rem)",
              fontWeight: 200,
              lineHeight: 1.15,
            }}
          >
            <span className="block">หาทางออกให้ธรรมชาติ</span>
            <span className="block italic" style={{ fontWeight: 300, color: EL.flameCore }}>
              {ELEMENTAL.taglineTh[1]}
            </span>
          </h2>
        </motion.div>
      </div>
    </section>
  );
}
