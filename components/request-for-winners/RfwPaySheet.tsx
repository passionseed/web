"use client";

import { useEffect, useRef, useState } from "react";

import { EL, EL_FONT } from "@/components/hackathon/poster/elemental/brand";
import { formatThaiDate } from "@/lib/content/shift-cohort";

import { DeadlineLine } from "./DeadlineLine";
import { RFW, priceLine } from "./facts";
import { BODY_FONT } from "./parts";
import { RfwQuickForm } from "./RfwQuickForm";

/** "4 สัปดาห์ เริ่ม จ. 21 ธ.ค. จ่ายครั้งเดียวผ่าน PromptPay" */
export function offerLine(): string {
  return [`${RFW.weeks} สัปดาห์`, RFW.startsOn && `เริ่ม ${formatThaiDate(RFW.startsOn)}`, RFW.payTh].filter(Boolean).join(" · ");
}

/** The whole way to paid, before anyone starts typing. */
const STEPS = ["กรอกชื่อกับเบอร์", "สแกน QR จ่าย", "อัปโหลดสลิป"];

/** The price, what it covers and the three steps, at the top of both forms. */
export function Offer({ heading = "h2" }: { heading?: "h2" | "p" }) {
  const Tag = heading;
  const price = priceLine(RFW.priceBaht);
  return (
    <div>
      <Tag className="text-xl text-[#faf8f4] sm:text-2xl" style={{ fontFamily: EL_FONT.display, fontWeight: 300 }}>
        สมัคร {RFW.name}
      </Tag>
      {price && (
        <p className="mt-1 tabular-nums" style={{ fontFamily: EL_FONT.display, fontWeight: 300, fontSize: "3.25rem", lineHeight: 1.1, color: EL.flameCore }}>
          {price}
        </p>
      )}
      <p className="mt-1 text-sm text-[#e8e3d9]" style={{ fontFamily: BODY_FONT }}>
        {offerLine()}
      </p>
      <ol className="mt-4 flex justify-between gap-2 border-y border-[#f3efe6]/15 py-2.5 text-[0.8rem] text-[#e8e3d9]" style={{ fontFamily: BODY_FONT }}>
        {STEPS.map((step, i) => (
          <li key={step} className="whitespace-nowrap">
            <span className="mr-1 font-semibold text-[#ffd57a]">{i + 1}</span>
            {step}
          </li>
        ))}
      </ol>
    </div>
  );
}

/**
 * Every `<a href="#pay">` on the page opens the form right where the reader
 * is, so nobody scrolls through a ten-screen launch to find it. Without
 * JavaScript (or <dialog>), the link still goes to the same form at #pay.
 */
export function RfwPaySheet() {
  const dialog = useRef<HTMLDialogElement>(null);
  // Mounted on first use: two forms on first paint would be waste.
  const [used, setUsed] = useState(false);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
      const link = (event.target as Element | null)?.closest?.('a[href="#pay"]');
      const el = dialog.current;
      if (!link || !el || typeof el.showModal !== "function") return;
      event.preventDefault();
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
    return () => {
      document.removeEventListener("click", onClick);
      el?.removeEventListener("close", onClose);
      onClose();
    };
  }, []);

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
        <Offer />
        <div className="mt-5">{used && <RfwQuickForm />}</div>
        <DeadlineLine className="mt-4 text-center text-sm text-[#ffd57a]" />
      </div>
    </dialog>
  );
}
