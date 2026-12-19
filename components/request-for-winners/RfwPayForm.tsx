"use client";

import { Download, Upload } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { EL, EL_FONT } from "@/components/hackathon/poster/elemental/brand";
import { prepareSlip } from "@/lib/hackathon/elemental/slip-image";
import { SHIFT_PAYMENT } from "@/lib/content/shift-cohort";

import { RFW } from "./facts";
import { BODY_FONT, ButtonFace, GHOST_BUTTON, LINE, MAIN_BUTTON } from "./parts";
import { savePayUrl } from "./payLink";
import { RfwDiscordJoin } from "./RfwDiscordJoin";
import { SLIP_SENT_EVENT } from "./RfwPayStage";
import { trackRfw } from "./rfwTrack";

type State = "idle" | "sending" | "sent" | "error";

const ERRORS: Record<string, string> = {
  file_type: "ไฟล์นี้ไม่ใช่รูป ลองส่งรูปสลิปเป็น JPG หรือ PNG",
  file_size: "รูปใหญ่เกินไป ลองแคปหน้าจอสลิปแล้วส่งใหม่",
  rate_limited: "ส่งหลายครั้งเกินไป รอสักครู่แล้วลองใหม่",
  closed: "ลิงก์นี้ไม่รับสลิปแล้ว รีเฟรชหน้านี้ดูสถานะ",
};

const QR_FILE = "passionseed-promptpay.png";

/** The QR as a file, ready before the tap: iPhones only open the share sheet straight from one. */
function useQrFile(src: string): File | null {
  const [file, setFile] = useState<File | null>(null);
  useEffect(() => {
    let live = true;
    fetch(src)
      .then((res) => res.blob())
      .then((blob) => live && setFile(new File([blob], QR_FILE, { type: blob.type || "image/png" })))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [src]);
  return file;
}

/** Offer the QR for saving: the share sheet on phones that have one, a download elsewhere. */
async function offerQr(file: File | null, src: string) {
  const phone = window.matchMedia("(pointer: coarse)").matches;
  if (file && phone && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return;
    } catch (error) {
      if ((error as Error).name === "AbortError") return;
    }
  }
  const url = file ? URL.createObjectURL(file) : src;
  const link = document.createElement("a");
  link.href = url;
  link.download = QR_FILE;
  document.body.append(link);
  link.click();
  link.remove();
  if (file) window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/**
 * The QR to pay, then the slip upload. With qrSrc the QR carries the amount;
 * without it, the printed PromptPay QR and the amount to type in. Staff check
 * every slip by hand, so the page says so instead of claiming it's paid. Once the slip is in, the
 * round's Discord invite: from the upload's reply, or from the server (`discordUrl`) when the slip was
 * sent before (Big, 2026-12-18).
 */
export function RfwPayForm({
  token,
  qrSrc,
  amountLabel,
  alreadySent,
  discordUrl: sentDiscordUrl = null,
}: {
  token: string;
  qrSrc: string | null;
  amountLabel: string | null;
  alreadySent: boolean;
  discordUrl?: string | null;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<State>(alreadySent ? "sent" : "idle");
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [offered, setOffered] = useState(false);
  const [discordUrl, setDiscordUrl] = useState<string | null>(sentDiscordUrl);
  const done = useRef<HTMLDivElement>(null);
  // Come back to this QR from the main page later, on this device.
  useEffect(() => savePayUrl(window.location.pathname), []);

  const saveSrc = qrSrc ?? SHIFT_PAYMENT.qrSrc;
  const qrFile = useQrFile(saveSrc);
  // The slip is in: take keyboard and screen reader users to the confirmation.
  useEffect(() => {
    if (state === "sent" && !alreadySent) done.current?.focus({ preventScroll: true });
  }, [state, alreadySent]);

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
      if (typeof data.discordUrl === "string" && data.discordUrl.startsWith("https://discord.gg/")) setDiscordUrl(data.discordUrl);
      setState("sent");
      window.dispatchEvent(new Event(SLIP_SENT_EVENT));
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
    const text = `ค่าเข้าร่วม ${RFW.paidName} ${amountLabel ?? ""} จ่ายผ่าน PromptPay แล้วอัปโหลดสลิปที่ลิงก์นี้\n${window.location.href}`;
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
  const save = () => {
    trackRfw("qr_saved");
    setOffered(true);
    void offerQr(qrFile, saveSrc);
  };

  const uploadInput = (
    <input
      ref={input}
      type="file"
      accept="image/*"
      className="sr-only"
      aria-label="อัปโหลดสลิป"
      onChange={(e) => void upload(e.target.files?.[0])}
    />
  );
  const problem = error && (
    <p role="alert" className="mt-3 text-sm text-[#ffb8a8]">
      {error}
    </p>
  );

  if (state === "sent") {
    return (
      <div style={{ fontFamily: BODY_FONT }}>
        <div ref={done} role="status" tabIndex={-1} className="outline-none">
          <p className="text-3xl text-[#faf8f4]" style={{ fontFamily: EL_FONT.display, fontWeight: 300, lineHeight: 1.25 }}>
            ได้รับสลิปแล้ว ขอบคุณนะ
          </p>
          {!discordUrl && <p className="mt-3 text-lg text-[#e8e3d9]">ทีม PassionSeed ตรวจสลิปแล้วจะส่งลิงก์เข้า Discord ให้ทาง LINE</p>}
        </div>
        {discordUrl && <RfwDiscordJoin url={discordUrl} className="mt-6" />}
        <a
          href={RFW.lineUrl}
          data-rfw-cta="slip_line"
          target="_blank"
          rel="noopener noreferrer"
          className="mt-6 inline-flex min-h-12 items-center rounded-full bg-[#06c755] px-6 text-base font-semibold text-white"
        >
          เพิ่มเพื่อน LINE @passionseed
        </a>
        <p className="mt-6">
          <button type="button" onClick={() => input.current?.click()} className="min-h-11 text-sm text-[#e8e3d9] underline underline-offset-4">
            ส่งผิดรูป? ส่งสลิปใหม่
          </button>
        </p>
        {uploadInput}
        {problem}
      </div>
    );
  }

  const step = (n: number, title: string) => (
    <h2 className="flex items-baseline gap-3 text-xl text-[#faf8f4]" style={{ fontFamily: EL_FONT.display, fontWeight: 300 }}>
      <span className="text-2xl tabular-nums" style={{ color: EL.flameCore }}>
        {n}
      </span>
      {title}
    </h2>
  );

  return (
    <div style={{ fontFamily: BODY_FONT }}>
      {step(1, `สแกน QR จ่าย ${amountLabel ?? ""}`)}
      <div className="mt-4 bg-white p-4">
        {/* A data URL or a fixed file: next/image adds nothing here. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={qr} alt="QR PromptPay ของ PassionSeed" className="mx-auto block w-full max-w-[240px]" />
        <p className="mt-1 text-center text-base font-semibold text-[#1b1720]">
          {qrSrc ? `ยอด ${amountLabel} ใส่ไว้ให้แล้ว` : `ใส่ยอด ${amountLabel} เองในแอป`}
        </p>
      </div>
      {/* One phone can't scan its own screen: saving the QR is the way to pay on it. */}
      <button type="button" onClick={save} className={`${MAIN_BUTTON} mt-3 w-full`}>
        <ButtonFace icon={Download}>บันทึกรูป QR</ButtonFace>
      </button>
      {/* We can't see whether the picture reached their photos, so say how to tell, never "saved". */}
      <p className={`mt-3 text-sm leading-relaxed ${offered ? "text-[#ffd57a]" : "text-[#e8e3d9]"}`} aria-live="polite">
        {offered
          ? "เลือก “บันทึกรูปภาพ” แล้วเปิดแอปธนาคาร เลือกสแกนจากรูปภาพ ถ้าไม่เห็นรูปในเครื่อง กดค้างที่ QR หรือแคปหน้าจอนี้ได้"
          : "จ่ายจากมือถือเครื่องนี้: บันทึกรูป QR แล้วเปิดแอปธนาคาร เลือกสแกนจากรูปภาพ"}
      </p>

      <div className={`mt-9 border-t ${LINE} pt-8`}>
        {step(2, "อัปโหลดสลิป")}
        <button
          type="button"
          onClick={() => input.current?.click()}
          disabled={state === "sending"}
          className={`${GHOST_BUTTON} mt-4 w-full disabled:opacity-60`}
        >
          <ButtonFace icon={Upload} busy={state === "sending"}>
            {state === "sending" ? "กำลังส่ง..." : "เลือกรูปสลิป"}
          </ButtonFace>
        </button>
        {uploadInput}
        {problem}
      </div>

      <div className={`mt-9 border-t ${LINE} pt-8`}>
        <p className="text-base text-[#faf8f4]">ผู้ปกครองเป็นคนจ่าย? ส่งหน้านี้ให้ผู้ปกครองได้เลย</p>
        <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-3">
          <button type="button" onClick={sharePayLink} className="min-h-12 rounded-full bg-[#06c755] px-6 py-3 text-base font-semibold text-white">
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
