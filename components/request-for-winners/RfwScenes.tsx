"use client";

import { useRef, useState, type ReactNode } from "react";
import Image from "next/image";
import { motion, useMotionValueEvent, useScroll, useTransform } from "framer-motion";

import { elementFrameUrl } from "@/components/hackathon/elemental/media";
import { useReducedMotionSafe } from "@/components/hackathon/elemental/use-reduced-motion";

/**
 * The Request for Winners pictures are Elemental's own scenes, played the
 * other way. On the hackathon page a calm valley gets wrecked as you scroll;
 * here the page opens on the wrecked valley, and scrolling through the 4
 * weeks rewinds it until the river runs clean again: from a contest project
 * to a fix that works in the real world. Art: public/hackathon/elemental/media
 * (river valley photo: Joana Abreu on Unsplash).
 */

const WRECKED_STILL = "/hackathon/elemental/media/elements/water-after.webp";

/** Frames of the water video, wrecked (36) to clean (1), that the rewind steps through. */
const REWIND_FRAMES = [36, 32, 28, 24, 20, 16, 12, 8, 4, 1];

/**
 * The hero: the wrecked valley behind the title, drifting slower than the
 * type as the page scrolls (the type rises, the picture sinks and grows).
 * Still for readers who asked for less motion.
 */
export function RfwHeroScene({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  const reduce = useReducedMotionSafe();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const pictureY = useTransform(scrollYProgress, [0, 1], ["0%", "22%"]);
  const pictureScale = useTransform(scrollYProgress, [0, 1], [1.04, 1.16]);
  const typeY = useTransform(scrollYProgress, [0, 1], ["0%", "-14%"]);

  return (
    <section ref={ref} className="relative isolate overflow-hidden">
      <motion.div
        aria-hidden="true"
        className="absolute inset-0 -z-10 will-change-transform"
        style={reduce ? undefined : { y: pictureY, scale: pictureScale }}
      >
        <Image
          src={WRECKED_STILL}
          alt=""
          fill
          priority
          sizes="100vw"
          className="object-cover object-[50%_88%]"
        />
      </motion.div>
      {/* Dark at the top for the bar and the title, dark at the bottom so the page carries on. */}
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10"
        style={{
          background:
            "linear-gradient(180deg, rgba(12,13,12,0.9) 0%, rgba(12,13,12,0.45) 30%, rgba(12,13,12,0.05) 52%, rgba(12,13,12,0.55) 78%, #0c0d0c 100%)",
        }}
      />
      <motion.div style={reduce ? undefined : { y: typeY }} className="will-change-transform">
        {children}
      </motion.div>
    </section>
  );
}

/**
 * The 4 weeks with the valley beside them (above them on phones). The
 * picture stays pinned while the route scrolls past, and steps from wrecked
 * to clean as the reader moves from the contest project to Demo Day.
 */
export function RfwRewind({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotionSafe();
  const [step, setStep] = useState(0);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const progress = useTransform(scrollYProgress, [0, 1], ["0%", "100%"]);

  useMotionValueEvent(scrollYProgress, "change", (v) => {
    setStep(Math.min(REWIND_FRAMES.length - 1, Math.max(0, Math.floor(v * REWIND_FRAMES.length))));
  });
  const shown = reduce ? REWIND_FRAMES.length - 1 : step;

  return (
    <div ref={ref} className="relative lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,0.85fr)] lg:gap-16">
      <div className="sticky top-0 z-20 -mx-5 mb-10 bg-[#0c0d0c] sm:-mx-10 lg:order-2 lg:top-[8svh] lg:mx-0 lg:mb-0 lg:self-start lg:bg-transparent">
        <div className="relative h-[42svh] overflow-hidden lg:aspect-[4/5] lg:h-auto lg:max-h-[84svh]">
          {REWIND_FRAMES.map((frame, i) => (
            // Plain <img>: ten small stacked frames, cross-faded by opacity.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={frame}
              src={elementFrameUrl("water", frame)}
              alt={i === shown ? "หุบเขาริมแม่น้ำ ค่อย ๆ กลับมาสะอาดเมื่อเลื่อนผ่าน 4 สัปดาห์" : ""}
              aria-hidden={i === shown ? undefined : true}
              loading="lazy"
              decoding="async"
              className="absolute inset-0 h-full w-full object-cover object-[50%_65%] transition-opacity duration-300"
              style={{ opacity: i === shown ? 1 : 0 }}
            />
          ))}
          <div
            aria-hidden="true"
            className="absolute inset-x-0 bottom-0 h-24 lg:hidden"
            style={{ background: "linear-gradient(180deg, transparent, #0c0d0c)" }}
          />
          <div aria-hidden="true" className="absolute inset-x-5 bottom-3 h-px bg-[#f3efe6]/25 sm:inset-x-10 lg:inset-x-4">
            <motion.div
              className="h-px bg-[#ffd57a]"
              style={reduce ? { width: "100%" } : { width: progress }}
            />
          </div>
        </div>
      </div>
      <div className="relative z-10 lg:order-1">{children}</div>
    </div>
  );
}
