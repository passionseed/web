"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";

import {
  shiftHighInterestSchema,
  toHighInterestErrors,
  type ShiftHighInterestErrors,
} from "@/lib/shift/highInterest";
import { trackMetaEvent } from "@/components/shift/MetaPixel";

import { useApplyClock } from "./applyClock";
import { RFW, maybeThaiDate, priceLine } from "./facts";
import { PAY_BUTTON } from "./parts";
import { savedPayUrl, savePayUrl } from "./payLink";
import { RfwNextSteps } from "./RfwNextSteps";
import { getRfwAttribution, trackRfw } from "./rfwTrack";

/**
 * The shortest way to paying: name and phone, LINE optional, then straight to
 * the PromptPay QR.
 * It saves through the live SHIFT High form's API (Request for Winners is
 * SHIFT High, brain decisions/log.md 2026-12-07). That table needs a team,
 * a LINE ID and a reason, so this form fills them with clear markers and
 * staff can tell these rows came from here.
 */

const FROM_HERE = "Request for Winners (สแกน QR)";
const NOT_GIVEN = "-";

type Status = "idle" | "sending" | "leaving" | "done" | "failed";

const BODY_FONT = "var(--font-bai-jamjuree), sans-serif";
const INPUT =
  "mt-1.5 block min-h-12 w-full border border-[#f3efe6]/35 bg-[#0b0a10] px-4 py-2.5 text-base text-[#faf8f4] placeholder:text-[#f3efe6]/40 focus:border-[#ffd57a] focus:outline-none";

function newSubmissionId(): string | undefined {
  try {
    return crypto.randomUUID();
  } catch {
    return undefined;
  }
}

export function RfwQuickForm() {
  const idRef = useRef<string | undefined>(undefined);
  const sendingRef = useRef(false);
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [lineId, setLineId] = useState("");
  const [errors, setErrors] = useState<ShiftHighInterestErrors>({});
  const [status, setStatus] = useState<Status>("idle");
  const { closed } = useApplyClock();
  // Applied on this phone before, and left to pay later: one tap back to the QR.
  const [resume, setResume] = useState<string | null>(null);
  useEffect(() => setResume(savedPayUrl()), []);
  const price = priceLine(RFW.priceBaht);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (sendingRef.current) return;

    idRef.current ??= newSubmissionId();
    const payload = {
      id: idRef.current,
      fullName,
      phone,
      lineId: lineId.trim() || NOT_GIVEN,
      teamName: FROM_HERE,
      reason: FROM_HERE,
      form: "quick" as const,
      attribution: getRfwAttribution(),
    };
    const parsed = shiftHighInterestSchema.safeParse(payload);
    if (!parsed.success) {
      const found = toHighInterestErrors(parsed.error);
      setErrors(found);
      trackRfw("invalid", Object.keys(found).join(","), { once: false });
      return;
    }

    sendingRef.current = true;
    setStatus("sending");
    try {
      const res = await fetch("/api/shift/high-interest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = await res.json().catch(() => ({}));
      if (res.status === 422 && body.fields) {
        setErrors(body.fields);
        setStatus("idle");
        trackRfw("invalid", Object.keys(body.fields).join(","), { once: false });
        return;
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      trackRfw("submitted", "quick");
      trackMetaEvent("Lead", { content_name: "request_for_winners" });
      // Straight to paying (Big, 2026-12-14). Without a pay link, the thank-you.
      if (typeof body.payUrl === "string" && body.payUrl.startsWith("/request-for-winners/pay/")) {
        savePayUrl(body.payUrl);
        window.location.assign(body.payUrl);
        // Stay on "opening the QR" while the pay page loads.
        setStatus("leaving");
        return;
      }
      setStatus("done");
    } catch {
      setStatus("failed");
      trackRfw("submit_failed", "quick", { once: false });
    } finally {
      sendingRef.current = false;
    }
  }

  if (status === "done") {
    return (
      <div
        role="status"
        className="border border-[#f3efe6]/30 px-5 py-8 text-[#faf8f4]"
        style={{ fontFamily: BODY_FONT }}
      >
        <p className="text-2xl font-semibold">ได้รับแล้ว ขอบคุณนะ</p>
        <RfwNextSteps className="mt-6 text-[#e8e3d9]" />
      </div>
    );
  }

  if (closed) {
    return (
      <div style={{ fontFamily: BODY_FONT }}>
        <p className="text-xl font-semibold text-[#faf8f4]">ปิดรับสมัครแล้ว {maybeThaiDate(RFW.closesOn)}</p>
        <a
          href={RFW.lineUrl}
          data-rfw-cta="closed_line"
          target="_blank"
          rel="noopener noreferrer"
          className="mt-4 inline-block text-base text-[#e8e3d9] underline underline-offset-4"
        >
          ทักทีมทาง LINE @passionseed
        </a>
      </div>
    );
  }

  const busy = status === "sending" || status === "leaving";
  return (
    <form
      onSubmit={submit}
      onFocus={() => trackRfw("form_start", "quick")}
      noValidate
      className="space-y-4"
      style={{ fontFamily: BODY_FONT }}
    >
      {resume && (
        <a
          href={resume}
          data-rfw-cta="resume_pay"
          className="block border-l-2 border-[#ffd57a] bg-[#ffd57a]/10 px-4 py-3 text-base text-[#faf8f4]"
        >
          สมัครไว้แล้ว? <span className="underline underline-offset-4">กลับไปหน้าจ่ายเงิน</span>
        </a>
      )}
      <label className="block text-base text-[#faf8f4]">
        ชื่อ-นามสกุล
        <input
          name="fullName"
          autoComplete="name"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          className={INPUT}
          aria-invalid={Boolean(errors.fullName)}
        />
        {errors.fullName && <span role="alert" className="mt-1 block text-sm text-[#ffb8a8]">{errors.fullName}</span>}
      </label>
      <label className="block text-base text-[#faf8f4]">
        เบอร์โทร
        <input
          name="phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          placeholder="0812345678"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          className={INPUT}
          aria-invalid={Boolean(errors.phone)}
        />
        {errors.phone && <span role="alert" className="mt-1 block text-sm text-[#ffb8a8]">{errors.phone}</span>}
      </label>
      <label className="block text-base text-[#faf8f4]">
        LINE ID <span className="text-[#f3efe6]/60">(ไว้ส่งลิงก์ Discord ไม่ใส่ก็ได้)</span>
        <input
          name="lineId"
          autoComplete="off"
          value={lineId}
          onChange={(e) => setLineId(e.target.value)}
          className={INPUT}
        />
      </label>
      {status === "failed" && (
        <p role="alert" className="text-sm text-[#ffb8a8]">
          ส่งไม่สำเร็จ ลองกดอีกครั้งนะ
        </p>
      )}
      <button type="submit" disabled={busy} className={`${PAY_BUTTON} w-full disabled:opacity-60`}>
        {status === "leaving" ? "กำลังเปิด QR..." : busy ? "กำลังส่ง..." : price && RFW.priceBaht ? `ไปสแกน QR จ่าย ${price}` : "ส่ง"}
      </button>
    </form>
  );
}
