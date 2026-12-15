"use client";

import { useEffect, useState } from "react";

import { PAY_BUTTON, BODY_FONT, payLabel } from "./parts";

/**
 * The pay button in the pinned bar. It comes in once the hero's own button has
 * scrolled away, and steps aside while the form at the end is on screen, so
 * there is always exactly one gold button in view.
 */
export function RfwPinnedPay() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    let formInView = false;
    const update = () => setShow(window.scrollY > window.innerHeight * 0.3 && !formInView);
    const form = document.getElementById("pay");
    const io = form
      ? new IntersectionObserver(([entry]) => {
          formInView = entry.isIntersecting;
          update();
        }, { rootMargin: "-45% 0px 0px 0px" })
      : null;
    if (form) io?.observe(form);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => {
      window.removeEventListener("scroll", update);
      io?.disconnect();
    };
  }, []);
  return (
    <a
      href="#pay"
      data-rfw-cta="topbar"
      aria-hidden={!show}
      tabIndex={show ? 0 : -1}
      className={`${PAY_BUTTON} !min-h-11 !px-5 !py-1 !text-sm transition-[opacity,transform] duration-200 ${show ? "" : "!pointer-events-none -translate-y-2 opacity-0"}`}
      style={{ fontFamily: BODY_FONT }}
    >
      {payLabel()}
    </a>
  );
}
