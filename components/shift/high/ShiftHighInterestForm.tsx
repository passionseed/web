"use client";

import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { ArrowRight, Check } from "lucide-react";

import {
  shiftHighInterestSchema,
  toHighInterestErrors,
  type ShiftHighInterestErrors,
  type ShiftHighInterestInput,
} from "@/lib/shift/highInterest";
import { RfwNextSteps } from "@/components/request-for-winners/RfwNextSteps";
import { getRfwAttribution, trackRfw } from "@/components/request-for-winners/rfwTrack";
import { trackMetaEvent } from "@/components/shift/MetaPixel";

import local from "./shiftHigh.module.css";

/**
 * The /shift/high form: five answers, no login, opened by scanning a QR on a
 * slide. The schema is the same one the API runs, so errors show before
 * submit; the server still decides.
 */

type Status = "idle" | "sending" | "done" | "error";
type Field = Exclude<keyof ShiftHighInterestInput, "id" | "form" | "attribution">;

const EMPTY: Record<Field, string> = {
  fullName: "",
  teamName: "",
  phone: "",
  lineId: "",
  reason: "",
  website: "",
};

/** One id per form, so a double tap or a retry saves a single row. */
function newSubmissionId(): string | undefined {
  try {
    return crypto.randomUUID();
  } catch {
    // Old in-app browsers: the server picks the id.
    return undefined;
  }
}

function revealFirstError(form: HTMLFormElement | null) {
  requestAnimationFrame(() => {
    const alert = form?.querySelector<HTMLElement>("[role=alert]");
    (alert?.closest("fieldset") ?? alert)?.scrollIntoView({ behavior: "smooth", block: "center" });
  });
}

/** One question: label, optional hint, the control, then its error. */
function Question({
  label,
  htmlFor,
  hint,
  error,
  children,
}: {
  label: string;
  htmlFor: string;
  hint?: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <fieldset className={local.field}>
      <legend className="sr-only">{label}</legend>
      <label htmlFor={htmlFor} className={local.label}>
        {label}
      </label>
      {hint && <p className={local.hint}>{hint}</p>}
      {children}
      {error && (
        <p className={local.error} role="alert">
          {error}
        </p>
      )}
    </fieldset>
  );
}

function Done() {
  return (
    <div className={local.done} role="status">
      <span className={local.doneMark} aria-hidden="true">
        <Check className="h-7 w-7" strokeWidth={2.5} />
      </span>
      <h2 className={local.doneTitle}>ได้รับข้อมูลแล้ว ขอบคุณนะ</h2>
      <RfwNextSteps className={local.doneText} />
    </div>
  );
}

export function ShiftHighInterestForm() {
  const formRef = useRef<HTMLFormElement>(null);
  const idRef = useRef<string | undefined>(undefined);
  const sendingRef = useRef(false);
  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState<ShiftHighInterestErrors>({});
  const [status, setStatus] = useState<Status>("idle");

  function set(field: Field, value: string) {
    setValues((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: undefined }));
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    // State updates land a frame late; the ref stops a fast second tap.
    if (sendingRef.current) return;

    idRef.current ??= newSubmissionId();
    const payload = { ...values, id: idRef.current, form: "high" as const, attribution: getRfwAttribution() };
    const parsed = shiftHighInterestSchema.safeParse(payload);
    if (!parsed.success) {
      const found = toHighInterestErrors(parsed.error);
      setErrors(found);
      trackRfw("invalid", Object.keys(found).join(","), { once: false });
      revealFirstError(formRef.current);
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
        revealFirstError(formRef.current);
        trackRfw("invalid", Object.keys(body.fields).join(","), { once: false });
        return;
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      trackRfw("submitted", "high");
      trackMetaEvent("Lead", { content_name: "shift_high" });
      // Straight to paying (Big, 2026-12-14). Without a pay link, the thank-you.
      if (typeof body.payUrl === "string" && body.payUrl.startsWith("/request-for-winners/pay/")) {
        window.location.assign(body.payUrl);
        return;
      }
      setStatus("done");
    } catch {
      setStatus("error");
      trackRfw("submit_failed", "high", { once: false });
    } finally {
      sendingRef.current = false;
    }
  }

  if (status === "done") return <Done />;

  return (
    <form ref={formRef} onSubmit={submit} onFocus={() => trackRfw("form_start", "high")} noValidate>
      <Question label="ชื่อ-นามสกุล" htmlFor="high-full-name" error={errors.fullName}>
        <input
          id="high-full-name"
          aria-invalid={errors.fullName ? true : undefined}
          className={local.input}
          value={values.fullName}
          onChange={(e) => set("fullName", e.target.value)}
          placeholder="ชื่อจริง นามสกุล"
          autoComplete="name"
          maxLength={80}
        />
      </Question>

      <Question label="ชื่อทีม" htmlFor="high-team-name" error={errors.teamName}>
        <input
          id="high-team-name"
          aria-invalid={errors.teamName ? true : undefined}
          className={local.input}
          value={values.teamName}
          onChange={(e) => set("teamName", e.target.value)}
          placeholder="ชื่อทีมใน Elemental"
          autoComplete="off"
          maxLength={80}
        />
      </Question>

      <Question label="เบอร์โทร" htmlFor="high-phone" error={errors.phone}>
        <input
          id="high-phone"
          aria-invalid={errors.phone ? true : undefined}
          className={local.input}
          value={values.phone}
          onChange={(e) => set("phone", e.target.value)}
          placeholder="0812345678"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          maxLength={20}
        />
      </Question>

      <Question label="LINE ID" htmlFor="high-line-id" error={errors.lineId}>
        <input
          id="high-line-id"
          aria-invalid={errors.lineId ? true : undefined}
          className={local.input}
          value={values.lineId}
          onChange={(e) => set("lineId", e.target.value)}
          placeholder="LINE ID ของเรา"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          autoComplete="off"
          maxLength={50}
        />
      </Question>

      <Question
        label="ทำไมถึงสนใจ SHIFT High?"
        htmlFor="high-reason"
        hint="เขียนสั้นๆ ได้เลย"
        error={errors.reason}
      >
        <textarea
          id="high-reason"
          aria-invalid={errors.reason ? true : undefined}
          className={`${local.input} ${local.textarea}`}
          value={values.reason}
          onChange={(e) => set("reason", e.target.value)}
          maxLength={1000}
        />
      </Question>

      {/* Honeypot: hidden from people, filled by bots. */}
      <input
        type="text"
        name="website"
        tabIndex={-1}
        autoComplete="off"
        value={values.website}
        onChange={(e) => set("website", e.target.value)}
        className="absolute -left-[9999px] h-0 w-0 opacity-0"
        aria-hidden="true"
      />

      <div className={local.send}>
        {status === "error" && (
          <p className={local.error} role="alert">
            ส่งไม่สำเร็จ ลองกดส่งใหม่อีกครั้งนะ ข้อมูลที่กรอกยังอยู่ครบ
          </p>
        )}
        <button type="submit" disabled={status === "sending"} className={`site-button ${local.submit}`}>
          <span>{status === "sending" ? "กำลังส่ง..." : "ส่งข้อมูล"}</span>
          <ArrowRight className="h-5 w-5" aria-hidden="true" />
        </button>
        <p className={local.notice}>
          PassionSeed เก็บข้อมูลนี้ไว้เพื่อติดต่อเรื่อง SHIFT High เท่านั้น ไม่ส่งต่อให้ใคร
          ขอให้ลบได้ทุกเมื่อทาง IG หรือ LINE @passionseed
        </p>
      </div>
    </form>
  );
}
