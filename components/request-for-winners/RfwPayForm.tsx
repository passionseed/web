"use client";

import { useRef, useState } from "react";

import { EL_FONT } from "@/components/hackathon/poster/elemental/brand";
import { prepareSlip } from "@/lib/hackathon/elemental/slip-image";
import { SHIFT_PAYMENT } from "@/lib/content/shift-cohort";

import { RFW } from "./facts";
import { BODY_FONT, LINE, PRIMARY_BUTTON } from "./parts";
import { trackRfw } from "./rfwTrack";

type State = "idle" | "sending" | "sent" | "error";

const ERRORS: Record<string, string> = {
  file_type: "ไฟล์นี้ไม่ใช่รูป ลองส่งรูปสลิปเป็น JPG หรือ PNG",
  file_size: "รูปใหญ่เกินไป ลองแคปหน้าจอสลิปแล้วส่งใหม่",
  rate_limited: "ส่งหลายครั้งเกินไป รอสักครู่แล้วลองใหม่",
  closed: "ลิงก์นี้ไม่รับสลิปแล้ว รีเฟรชหน้านี้ดูสถานะ",
};

/**
 * The QR to pay, then the slip upload. With qrSrc the QR carries the amount;
 * without it, the printed PromptPay QR and the amount to type in. Staff check
 * every slip by hand, so the page says so instead of claiming it's paid.
 */
export function RfwPayForm({
  token,
  qrSrc,
  amountLabel,
  alreadySent,
}: {
  token: string;
  qrSrc: string | null;
  amountLabel: string | null;
  alreadySent: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<State>(alreadySent ? "sent" : "idle");
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  async function upload(file: File | undefined) {
    if (!file) return;
    setError(null);
    const ready = await prepareSlip(file);
    if (!ready) {
      setError(ERRORS.file_type);
      return;
    }
    setState("sending");
    try {
      const body = new FormData();
      body.append("slip", ready);
      const res = await fetch(`/api/rfw/pay/${encodeURIComponent(token)}/slip`, { method: "POST", body });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(ERRORS[data.error as string] ?? "ส่งไม่สำเร็จ ลองใหม่อีกครั้ง");
        setState("error");
        trackRfw("slip_failed", String(data.error ?? res.status), { once: false });
        return;
      }
      setState("sent");
      trackRfw("slip_sent");
    } catch {
      setError("ส่งไม่สำเร็จ ลองใหม่อีกครั้ง");
      setState("error");
      trackRfw("slip_failed", "network", { once: false });
    } finally {
      if (input.current) input.current.value = "";
    }
  }

  function sharePayLink() {
    trackRfw("parent_shared", "pay_line", { once: false });
    const text = `ค่าเข้าร่วม ${RFW.name} ${amountLabel ?? ""} จ่ายผ่าน PromptPay แล้วอัปโหลดสลิปที่ลิงก์นี้\n${window.location.href}`;
    window.open(`https://line.me/R/share?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
  }

  async function copyPayLink() {
    trackRfw("parent_shared", "pay_copy", { once: false });
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  const qr = qrSrc ?? SHIFT_PAYMENT.qrCardSrc;
  return (
    <div style={{ fontFamily: BODY_FONT }}>
      <ol className="mt-8 space-y-2 text-base text-[#e8e3d9]">
        <li>1. สแกน QR ด้วยแอปธนาคาร หรือบันทึกรูป QR แล้วเปิดในแอป</li>
        <li>2. {qrSrc ? `ยอด ${amountLabel ?? ""} ใส่ไว้ให้แล้ว` : `ใส่ยอด ${amountLabel ?? ""} เอง`}</li>
        <li>3. จ่ายแล้วอัปโหลดสลิปด้านล่าง</li>
      </ol>

      <div className="mt-8 bg-white p-4 sm:p-6">
        {/* A data URL or a fixed file: next/image adds nothing here. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={qr} alt="QR PromptPay ของ PassionSeed" className="mx-auto block w-full max-w-[320px]" />
      </div>
      <a
        href={qrSrc ?? SHIFT_PAYMENT.qrSrc}
        download="passionseed-promptpay.png"
        onClick={() => trackRfw("qr_saved")}
        className="mt-4 inline-block text-base text-[#e8e3d9] underline underline-offset-4"
      >
        บันทึกรูป QR
      </a>

      <div className={`mt-10 border-t ${LINE} pt-8`}>
        {state === "sent" ? (
          <div role="status">
            <p className="text-2xl text-[#faf8f4]" style={{ fontFamily: EL_FONT.display, fontWeight: 300 }}>
              ได้รับสลิปแล้ว ขอบคุณนะ
            </p>
            <p className="mt-2 text-base text-[#e8e3d9]">
              ทีม PassionSeed ตรวจสลิปแล้วจะส่งลิงก์เข้า Discord ให้ทาง LINE
            </p>
            <button
              type="button"
              onClick={() => input.current?.click()}
              className="mt-4 text-sm text-[#e8e3d9] underline underline-offset-4"
            >
              ส่งสลิปใหม่
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => input.current?.click()}
            disabled={state === "sending"}
            className={`${PRIMARY_BUTTON} w-full disabled:opacity-60`}
            style={{ fontWeight: 600 }}
          >
            {state === "sending" ? "กำลังส่ง..." : "อัปโหลดสลิป"}
          </button>
        )}
        <input
          ref={input}
          type="file"
          accept="image/*"
          className="sr-only"
          aria-label="อัปโหลดสลิป"
          onChange={(e) => void upload(e.target.files?.[0])}
        />
        {error && (
          <p role="alert" className="mt-3 text-sm text-[#ffb8a8]">
            {error}
          </p>
        )}
      </div>

      <div className={`mt-10 border-t ${LINE} pt-8`}>
        <p className="text-base text-[#faf8f4]">ผู้ปกครองเป็นคนจ่าย? ส่งหน้านี้ให้ผู้ปกครองได้เลย</p>
        <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-3">
          <button type="button" onClick={sharePayLink} className="min-h-12 bg-[#06c755] px-5 py-3 text-base font-semibold text-white">
            ส่งลิงก์จ่ายเงินทาง LINE
          </button>
          <button type="button" onClick={() => void copyPayLink()} className="min-h-12 text-base text-[#e8e3d9] underline underline-offset-4">
            {copied ? "คัดลอกลิงก์แล้ว" : "คัดลอกลิงก์"}
          </button>
        </div>
      </div>
    </div>
  );
}
