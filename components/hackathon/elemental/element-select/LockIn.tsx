"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import Link from "next/link";

import { EL_FONT } from "@/components/hackathon/poster/elemental/brand";
import { sfxElement } from "@/lib/hackathon/elemental/quiz-sfx";

import { ELEMENT_CHAPTERS, elementLabel, type ElementKey } from "../media";
import { IconFlash, IconFx } from "../quiz/PixelArt";
import { hitClass, hitStyle } from "../quiz/hit";
import { play, startMusic } from "../quiz/sound";
import { SELECT_COPY } from "./copy";
import styles from "./element-select.module.css";

/**
 * The moment the element lands, like the quiz's reveal: one frame of its
 * colour, the icon flashes and takes its hit, its sound, then the line comes
 * up in steps. Its song starts under it. Closing goes back to the row with
 * the element in focus.
 */
export function LockIn({
  element,
  teamName,
  cell,
  demo,
  homeHref,
  onClose,
}: {
  element: ElementKey;
  teamName: string | null;
  cell: number;
  demo?: boolean;
  homeHref: string;
  onClose: () => void;
}) {
  const chapter = ELEMENT_CHAPTERS.find((c) => c.key === element)!;
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    play((o, t) => sfxElement(o, t, element), { channel: "reveal", replace: true });
    const song = setTimeout(() => startMusic(element), 900);
    closeRef.current?.focus();
    return () => clearTimeout(song);
  }, [element]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const delay = (ms: number) => ({ animationDelay: `${ms}ms` }) as CSSProperties;
  const button = { "--btn-bg": chapter.color, "--btn-ink": "#0c0d0c", "--btn-edge": chapter.color } as CSSProperties;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="lockin-title"
      className="absolute inset-0 z-40 flex flex-col items-center justify-center bg-[#0c0d0c]/90 px-6 text-center"
    >
      <div className={styles.flash} style={{ backgroundColor: chapter.color }} />
      <div className={`relative ${hitClass(element) ?? ""}`} style={hitStyle(cell)}>
        <IconFx element={element} cell={cell} id="lockin" />
        <div className="absolute inset-0">
          <IconFlash element={element} cell={cell} />
        </div>
      </div>
      <p className={`mt-14 text-sm text-[#e6e1d7] ${styles.rise}`} style={{ ...delay(250), fontFamily: EL_FONT.mono }}>
        {SELECT_COPY.team(teamName)} {SELECT_COPY.revealIs}
      </p>
      <h2
        id="lockin-title"
        className={`mt-2 text-6xl text-[#faf8f4] sm:text-7xl ${styles.rise}`}
        style={{ ...delay(400), fontFamily: EL_FONT.display, fontWeight: 300 }}
      >
        {elementLabel(chapter.th)}
      </h2>
      <p className={`mt-3 max-w-sm text-base text-[#e6e1d7] ${styles.rise}`} style={{ ...delay(550), fontFamily: EL_FONT.body }}>
        {chapter.subtitleTh}
      </p>
      <p className={`mt-6 max-w-sm text-xs text-[#f3efe6]/60 ${styles.rise}`} style={{ ...delay(700), fontFamily: EL_FONT.body }}>
        {SELECT_COPY.revealTell}
        {demo ? ` (${SELECT_COPY.demoSaved})` : ""}
      </p>
      <div className={`mt-10 flex w-full max-w-xs flex-col items-center gap-5 ${styles.rise}`} style={delay(850)}>
        <button ref={closeRef} type="button" onClick={onClose} className={`${styles.pixelButton} h-12 w-full px-6 text-base`} style={{ ...button, fontFamily: EL_FONT.body }}>
          {SELECT_COPY.revealProblems}
        </button>
        <Link href={homeHref} className="text-sm text-[#e6e1d7] underline underline-offset-4" style={{ fontFamily: EL_FONT.body }}>
          {SELECT_COPY.home}
        </Link>
      </div>
    </div>
  );
}
