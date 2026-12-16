"use client";

import { useEffect, useRef, useState } from "react";

import type { ApplyWay } from "./applyDraft";
import { RFW } from "./facts";
import { EL_FONT } from "@/components/hackathon/poster/elemental/brand";

import { RfwApplyPanel } from "./RfwApplyPanel";
import { RfwQuickForm } from "./RfwQuickForm";

/**
 * Every `<a href="#pay">` and `<a href="#talk">` on the page opens the form
 * right where the reader is, on that way in, so nobody scrolls through a ten-screen launch to find it. Without
 * JavaScript (or <dialog>), the link still goes to the same form at the end.
 */
export function RfwPaySheet({ openOnHash = false, winners = false }: { openOnHash?: boolean; winners?: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  // Mounted on first use: two forms on first paint would be waste.
  const [used, setUsed] = useState(false);
  const [way, setWay] = useState<ApplyWay>("pay");

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
      const link = (event.target as Element | null)?.closest?.('a[href="#pay"], a[href="#talk"], a[href="#apply"]');
      const el = dialog.current;
      if (!link || !el || typeof el.showModal !== "function") return;
      event.preventDefault();
      setWay(link.getAttribute("href") === "#talk" ? "talk" : "pay");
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
    const hash = window.location.hash;
    if (openOnHash && el && typeof el.showModal === "function" && (hash === "#pay" || hash === "#talk")) {
      setWay(hash === "#talk" ? "talk" : "pay");
      setUsed(true);
      if (!el.open) el.showModal();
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
      aria-label={`สมัคร ${RFW.name}`}
      onClick={(event) => {
        // A tap on the backdrop lands on the dialog itself.
        if (event.target === event.currentTarget) event.currentTarget.close();
      }}
      className="rfw-sheet m-0 mt-auto w-full max-w-none bg-transparent p-0 text-left outline-none sm:m-auto sm:max-w-[27rem]"
    >
      <style>{`.rfw-sheet::backdrop{background:rgba(6,6,16,.72)}.rfw-sheet[open]{animation:rfw-sheet .28s cubic-bezier(.22,1,.36,1)}@keyframes rfw-sheet{from{transform:translateY(32px);opacity:0}}@media (prefers-reduced-motion: reduce){.rfw-sheet[open]{animation:none}}`}</style>
      <div className="relative max-h-[92svh] overflow-y-auto border-t-2 border-[#ffd57a] bg-[#17131d] px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-6 sm:px-8 sm:pb-8 sm:pt-8">
        <button
          type="button"
          onClick={() => dialog.current?.close()}
          aria-label="ปิด"
          className="absolute right-2 top-2 grid h-11 w-11 place-items-center text-2xl leading-none text-[#e8e3d9] hover:text-white"
        >
          ×
        </button>
        {used &&
          (winners ? (
            // The winners' page: one free form, no price and no pay step.
            <div style={{ fontFamily: "var(--font-bai-jamjuree), sans-serif" }}>
              <h2 className="pr-10 text-xl text-[#faf8f4] sm:text-2xl" style={{ fontFamily: EL_FONT.display, fontWeight: 300 }}>
                {RFW.name}
              </h2>
              <p className="mb-5 mt-2 text-base text-[#e8e3d9]">ฟรีสำหรับผู้ชนะการแข่งขัน ไม่ต้องจ่าย</p>
              <RfwQuickForm way="winner" />
            </div>
          ) : (
            <RfwApplyPanel way={way} onWay={setWay} />
          ))}
      </div>
    </dialog>
  );
}
