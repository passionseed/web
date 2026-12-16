"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { Wordmark } from "@/components/brand/Wordmark";

import { BODY_FONT, ButtonFace, MAIN_BUTTON, APPLY_LABEL } from "./parts";

/**
 * The bar that stays on screen all the way down the main page, so paying is
 * never more than a tap away. Its button comes in once the hero's rocket
 * has gone, and the whole bar steps aside for the form at the end:
 * one pay button in view at a time, and nothing over the form.
 */
export function RfwPinnedBar() {
  const [past, setPast] = useState(false);
  const [atForm, setAtForm] = useState(false);
  useEffect(() => {
    const hero = document.querySelector<HTMLElement>('[data-rfw-section="hero"]');
    // In once the rocket has left the frame, so the button never sits on its flame.
    const onScroll = () => setPast(window.scrollY > ((hero?.offsetHeight ?? 0) - window.innerHeight) * 0.78);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    const form = document.getElementById("pay");
    const io = new IntersectionObserver(([entry]) => setAtForm(entry.isIntersecting), { rootMargin: "0px 0px -30% 0px" });
    if (form) io.observe(form);
    return () => {
      window.removeEventListener("scroll", onScroll);
      io.disconnect();
    };
  }, []);
  const pay = past && !atForm;
  return (
    <header
      className={`pointer-events-none fixed inset-x-0 top-0 z-40 bg-[linear-gradient(180deg,rgba(6,6,16,0.62),rgba(6,6,16,0))] transition-opacity duration-200 ${atForm ? "opacity-0" : ""}`}
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 sm:px-10">
        <Link
          href="/"
          aria-label="PassionSeed หน้าแรก"
          tabIndex={atForm ? -1 : 0}
          className={`text-[22px] text-[#faf8f4] ${atForm ? "" : "pointer-events-auto"}`}
        >
          <Wordmark />
        </Link>
        <a
          href="#pay"
          data-rfw-cta="topbar"
          aria-hidden={!pay}
          tabIndex={pay ? 0 : -1}
          className={`${MAIN_BUTTON} !min-h-11 !gap-2 !px-5 !py-1 !text-sm ${pay ? "pointer-events-auto" : "-translate-y-2 opacity-0"}`}
          style={{ fontFamily: BODY_FONT }}
        >
          <ButtonFace>{APPLY_LABEL}</ButtonFace>
        </a>
      </div>
    </header>
  );
}
