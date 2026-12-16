"use client";

import Link from "next/link";
import { useRef } from "react";
import { motion, useScroll, useTransform } from "framer-motion";

import { EL, EL_FONT } from "@/components/hackathon/poster/elemental/brand";
import { formatThaiDate } from "@/lib/content/shift-cohort";

import { DeadlineLine } from "./DeadlineLine";
import { RFW } from "./facts";
import { LaunchStage } from "./LaunchStage";
import { BODY_FONT, ButtonFace, GHOST_BUTTON, MAIN_BUTTON, APPLY_LABEL } from "./parts";

/** What a student asks before paying: how long, from when, and what it ends with. */
function facts(): { value: string; label: string }[] {
  const rows = [{ value: `${RFW.weeks} สัปดาห์`, label: RFW.formatTh ?? "" }];
  if (RFW.startsOn)
    rows.push({ value: `เริ่ม ${formatThaiDate(RFW.startsOn, false)}`, label: RFW.sessionTime ? `${RFW.sessionTime} น.` : "" });
  if (RFW.demoDayOn) rows.push({ value: "Demo Day", label: formatThaiDate(RFW.demoDayOn, false) });
  return rows;
}

/**
 * The first screen: a rocket on a winners' podium, what this is in one line,
 * and the two ways in: apply, or talk to the team first. Scrolling launches the rocket; the sky darkens
 * into the colour the launch section opens on, so the two join without a cut.
 */
export function RfwHero() {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  // Readers who ask for less motion get a hero one screen tall (CSS below), so there is no scroll to launch
  // on: the rocket stays put. Same markup either way, so the server's HTML always matches.
  const launch = useTransform(scrollYProgress, (v) => (ref.current && ref.current.offsetHeight > window.innerHeight * 1.3 ? v : 0));
  const copy = useTransform(launch, [0.04, 0.34], [1, 0]);
  const copyY = useTransform(launch, [0.04, 0.34], [0, -40]);
  const hidden = useTransform(launch, (v) => (v > 0.36 ? "hidden" : "visible"));
  // Solid by 0.84: that is where the next section starts sliding over this one.
  const space = useTransform(launch, [0.54, 0.83], [0, 1]);

  return (
    <section ref={ref} data-rfw-section="hero" className="relative h-[260vh] [--H:100vh] supports-[height:100svh]:h-[260svh] supports-[height:100svh]:[--H:100svh] motion-reduce:!h-[var(--H)]">
      <div className="sticky top-0 h-[var(--H)] overflow-hidden">
        <LaunchStage launch={launch} />
        {/* Shade on the copy's side only: the picture keeps its light. */}
        <motion.div
          aria-hidden="true"
          style={{ opacity: copy }}
          className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(16,16,44,0.72)_0%,rgba(16,16,44,0.36)_26%,rgba(16,16,44,0)_42%,rgba(14,11,16,0)_74%,rgba(14,11,16,0.7)_86%)] [@media(min-aspect-ratio:5/8)]:bg-[linear-gradient(90deg,rgba(16,16,44,0.82)_0%,rgba(16,16,44,0.6)_34%,rgba(16,16,44,0)_62%)]"
        />
        <motion.div
          aria-hidden="true"
          style={{ opacity: space }}
          className="pointer-events-none absolute inset-0 bg-[#06204c] motion-reduce:hidden"
        />
        <motion.div
          style={{ opacity: copy, y: copyY, visibility: hidden }}
          className="relative mx-auto flex h-full max-w-6xl flex-col justify-between px-5 pb-6 pt-[4.75rem] sm:px-10 [@media(min-aspect-ratio:5/8)]:justify-center [@media(min-aspect-ratio:5/8)]:gap-9 [@media(min-aspect-ratio:5/8)]:pb-10"
        >
          <h1 className="max-w-[36rem] text-[#faf8f4] [text-shadow:0_1px_18px_rgba(16,16,44,0.5)]" style={{ fontFamily: EL_FONT.display }}>
            <span className="block italic" style={{ fontWeight: 300, color: EL.flameCore, fontSize: "clamp(1.35rem, 2.6vw, 2.25rem)", lineHeight: 1.2 }}>
              {RFW.name}
            </span>
            <span className="mt-2 block sm:mt-4" style={{ fontWeight: 300, fontSize: "clamp(1.85rem, 4.1vw, 3.6rem)", lineHeight: 1.22 }}>
              <span className="block whitespace-nowrap">เคยชนะการแข่งขันมาแล้ว</span>
              <span className="whitespace-nowrap">เอาผลงานนั้นไปทำให้</span>
              <span className="whitespace-nowrap">เป็นธุรกิจจริง</span>
            </span>
          </h1>

          <div className="max-w-[34rem]" style={{ fontFamily: BODY_FONT }}>
            <dl className="grid grid-cols-3 gap-3 sm:gap-8">
              {facts().map((f) => (
                <div key={f.value} className="flex flex-col-reverse justify-end">
                  <dt className="text-xs text-[#f3efe6]/85 sm:text-sm">{f.label}</dt>
                  <dd className="text-[0.95rem] font-semibold text-[#faf8f4] sm:text-xl">{f.value}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-4 grid grid-cols-2 gap-3 sm:mt-6 sm:flex">
              <a href="#pay" data-rfw-cta="hero" className={`${MAIN_BUTTON} sm:min-w-[12rem]`}>
                <ButtonFace>{APPLY_LABEL}</ButtonFace>
              </a>
              <a href="#talk" data-rfw-cta="hero_talk" className={`${GHOST_BUTTON} !px-4 sm:!px-6`}>
                คุยกับทีมก่อน
              </a>
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-1 text-sm sm:mt-4 sm:justify-start">
              <DeadlineLine className="font-semibold text-[#ffd57a]" />
              <Link
                href="/request-for-winners/parent"
                data-rfw-cta="hero_parent"
                className="text-[#f3efe6] underline underline-offset-4 hover:text-white"
              >
                สำหรับผู้ปกครอง
              </Link>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
