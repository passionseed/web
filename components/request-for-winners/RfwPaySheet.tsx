"use client";

import { useEffect, useRef, useState } from "react";

import type { ApplyWay } from "./applyDraft";
import { RFW } from "./facts";

import { RfwApplyPanel } from "./RfwApplyPanel";
import { RfwQuickForm } from "./RfwQuickForm";
import s from "./sheet.module.css";

/** Which form each link opens. `#apply` is the contest winner's free form: no price, no pay step. */
const WAY_BY_HASH: Record<string, ApplyWay> = { "#pay": "pay", "#talk": "talk", "#apply": "winner" };
const LINKS = Object.keys(WAY_BY_HASH)
  .map((hash) => `a[href="${hash}"]`)
  .join(", ");

/**
 * Every `<a href="#pay">`, `<a href="#talk">` and `<a href="#apply">` on the page opens the form
 * right where the reader is, on that way in, so nobody scrolls through a ten-screen launch to find it. Without
 * JavaScript (or <dialog>), the link still goes to the same form at the end.
 */
export function RfwPaySheet({ openOnHash = false }: { openOnHash?: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  // Mounted on first use: two forms on first paint would be waste.
  const [used, setUsed] = useState(false);
  const [way, setWay] = useState<ApplyWay>("pay");

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
      const link = (event.target as Element | null)?.closest?.(LINKS);
      const el = dialog.current;
      if (!link || !el || typeof el.showModal !== "function") return;
      event.preventDefault();
      setWay(WAY_BY_HASH[link.getAttribute("href") ?? ""] ?? "pay");
      setUsed(true);
      if (!el.open) el.showModal();
      // A mouse goes straight to the first field; on touch the keyboard waits for a tap.
      const mouse = window.matchMedia("(pointer: fine)").matches;
      window.requestAnimationFrame(() => ((mouse && el.querySelector("input")) || el).focus());
      document.documentElement.style.overflow = "hidden";
    };
    const el = dialog.current;
    const onClose = () => {
      document.documentElement.style.overflow = "";
    };
    document.addEventListener("click", onClick);
    el?.addEventListener("close", onClose);
    // A link from another page (the parents' page, a lost pay link) arrives as /shift-high#pay or #talk:
    // this page has no form at the end to scroll to, so open the form.
    const fromHash = WAY_BY_HASH[window.location.hash];
    if (openOnHash && el && typeof el.showModal === "function" && fromHash) {
      setWay(fromHash);
      setUsed(true);
      if (!el.open) el.showModal();
      // The sheet itself takes focus, not the close button, so no ring shows on a phone; Tab still reaches it.
      window.requestAnimationFrame(() => el.focus());
      document.documentElement.style.overflow = "hidden";
    }
    return () => {
      document.removeEventListener("click", onClick);
      el?.removeEventListener("close", onClose);
      onClose();
    };
  }, [openOnHash]);

  return (
    <dialog
      ref={dialog}
      tabIndex={-1}
      aria-label={`สมัคร ${way === "winner" ? RFW.name : RFW.paidName}`}
      onClick={(event) => {
        // A tap on the backdrop lands on the dialog itself.
        if (event.target === event.currentTarget) event.currentTarget.close();
      }}
      className={`${s.scope} ${s.sheet} m-0 mt-auto w-full max-w-none bg-transparent p-0 text-left outline-none sm:m-auto sm:max-w-[27rem]`}
    >
      <div className={s.panel}>
        <button type="button" onClick={() => dialog.current?.close()} aria-label="ปิด" className={s.close}>
          ×
        </button>
        {used &&
          (way === "winner" ? (
            // A contest winner: one free form, no price and no pay step.
            <div>
              <h2 className={s.title}>{RFW.name}</h2>
              <p className={s.lead}>ฟรีสำหรับผู้ชนะการแข่งขัน ไม่ต้องจ่าย</p>
              <RfwQuickForm way="winner" />
            </div>
          ) : (
            <RfwApplyPanel way={way} onWay={setWay} />
          ))}
      </div>
    </dialog>
  );
}
