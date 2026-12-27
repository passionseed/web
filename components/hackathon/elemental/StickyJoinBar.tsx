"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";

import { EL_FONT, EL_GROUND } from "@/components/hackathon/poster/elemental/brand";
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";

import styles from "./elemental-cinema.module.css";
import { hackingLineTh, PARTICIPANT_HOME_PATH, PARTICIPANT_SIGNIN_LABEL, useTeamsHacking } from "./ParticipantEntry";
import { Arrow } from "./share/Arrow";
import { thaiDayDate } from "./journey-steps";
import { trackCtaClick } from "./track";

/**
 * The fixed sign-up bar on phones (below 640px), once the hero is behind
 * the reader. It steps aside whenever another solid sign-up button is already
 * half on screen, so there are never two buttons at once, and while an
 * element's panel (#element-water) is open. Text links (the top bar, the
 * teaser) don't count: the bar stays up beside them, since it is the
 * stronger button.
 */

/** Every other solid sign-up button on the page (hero, steps, price, closing, the sheet's). */
const OTHER_CTAS = "[data-cta-solid]";
const SHEET_HASH = "#element-";

/** An element's panel is open: its hash is set, or a dialog is open. */
function sheetIsOpen(): boolean {
  return window.location.hash.startsWith(SHEET_HASH) || document.querySelector('[role="dialog"][data-state="open"]') !== null;
}

export function StickyJoinBar({ joinHref, open, show }: { joinHref: string; open: boolean; show: boolean }) {
  const teams = useTeamsHacking();
  const barRef = useRef<HTMLAnchorElement>(null);
  const [ctaInView, setCtaInView] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);

  useEffect(() => {
    const inView = new Set<Element>();
    const observed = new Set<Element>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.5) inView.add(entry.target);
          else inView.delete(entry.target);
        }
        setCtaInView(inView.size > 0);
      },
      { threshold: [0, 0.5, 1] }
    );

    // Sections and panels mount buttons after this bar does, so look again whenever the page changes.
    const scan = () => {
      for (const el of observed) {
        if (el.isConnected) continue;
        io.unobserve(el);
        observed.delete(el);
        inView.delete(el);
      }
      document.querySelectorAll(OTHER_CTAS).forEach((el) => {
        if (observed.has(el) || barRef.current?.contains(el)) return;
        observed.add(el);
        io.observe(el);
      });
      setCtaInView(inView.size > 0);
      setSheetOpen(sheetIsOpen());
    };

    let frame = 0;
    const scheduleScan = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        scan();
      });
    };
    scheduleScan();

    // The element panels set their hash with replaceState, which fires no
    // hashchange, but opening or closing one mounts or unmounts its dialog.
    const mutations = new MutationObserver(scheduleScan);
    mutations.observe(document.body, { childList: true, subtree: true });
    const onHash = () => setSheetOpen(sheetIsOpen());
    window.addEventListener("hashchange", onHash);
    window.addEventListener("popstate", onHash);

    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      io.disconnect();
      mutations.disconnect();
      window.removeEventListener("hashchange", onHash);
      window.removeEventListener("popstate", onHash);
    };
  }, []);

  const visible = show && !ctaInView && !sheetOpen;

  return (
    <Link
      ref={barRef}
      href={open ? joinHref : PARTICIPANT_HOME_PATH}
      data-cta={open ? "sticky" : "sticky-participant"}
      onClick={open ? () => trackCtaClick("sticky") : undefined}
      aria-hidden={visible ? undefined : true}
      tabIndex={visible ? undefined : -1}
      className={`fixed inset-x-0 bottom-0 z-30 block transition-[transform,visibility] duration-200 ease-out focus-visible:!outline-offset-[-4px] motion-reduce:transition-none sm:hidden ${
        visible ? "visible translate-y-0" : "invisible translate-y-full"
      }`}
      style={{
        backgroundColor: EL_GROUND.bg,
        borderTop: `1px solid ${EL_GROUND.rule}`,
        color: EL_GROUND.text,
        paddingBottom: "env(safe-area-inset-bottom)",
      }}
    >
      <span className="flex h-14 items-center justify-between gap-3 px-4">
        <span className="min-w-0 truncate text-[15px]" style={{ fontFamily: EL_FONT.body }}>
          {open ? (
            <>
              <span style={{ color: EL_GROUND.number }}>฿{ELEMENTAL.groupPriceBaht}/คน กับเพื่อน</span>
              <span style={{ color: EL_GROUND.secondary }}> · ปิด {thaiDayDate(ELEMENTAL.registrationClosesOn)}</span>
            </>
          ) : (
            <span style={{ color: EL_GROUND.secondary }}>{hackingLineTh(teams)}</span>
          )}
        </span>
        <span
          className="inline-flex h-10 shrink-0 items-center px-4 text-[16px] font-semibold"
          style={{ fontFamily: EL_FONT.body, backgroundColor: EL_GROUND.action, color: EL_GROUND.actionInk }}
        >
          {open ? "สมัคร" : "เข้าสู่ระบบ"} <Arrow weight="bold" className="ml-1.5" />
        </span>
      </span>
    </Link>
  );
}

/**
 * The top bar's "สมัคร →" on the landing page (data-cta="topbar"), or
 * "ปิดรับสมัครแล้ว" once sign-up has closed. ElementalTopBar renders it from
 * its `join` prop; it lives in this client file so the top bar itself stays
 * usable from server pages.
 */
export function TopBarJoinLink({ href, open }: { href: string; open: boolean }) {
  if (!open) {
    return (
      <Link
        href={PARTICIPANT_HOME_PATH}
        data-cta="topbar-participant"
        className="-mr-2 inline-flex min-h-11 items-center px-2 text-[15px] italic"
        style={{ fontFamily: EL_FONT.display, fontWeight: 300 }}
      >
        <span className={styles.textLink}>
          {PARTICIPANT_SIGNIN_LABEL} <Arrow />
        </span>
      </Link>
    );
  }
  return (
    <Link
      href={href}
      data-cta="topbar"
      onClick={() => trackCtaClick("topbar")}
      // A 44px tap target; the underline stays on the inner span, under the text.
      className="-mr-2 inline-flex min-h-11 items-center px-2 text-[15px] italic"
      style={{ fontFamily: EL_FONT.display, fontWeight: 300 }}
    >
      <span className={styles.textLink}>
        สมัคร <Arrow />
      </span>
    </Link>
  );
}
