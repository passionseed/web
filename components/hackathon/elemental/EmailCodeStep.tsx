"use client";

import { useEffect, useRef, useState } from "react";

import { EL } from "@/components/hackathon/poster/elemental/brand";
import { SHIFT_PAYMENT } from "@/lib/content/shift-cohort";

/**
 * The 6-digit email code, the backup to Discord one-tap. Two places use it:
 * - the pay page (EmailCodeStep): the code goes to the sign-up's own email,
 *   shown masked; server side app/api/hackathon/elemental/[token]/account/
 * - the home's sign-in screen (HomeSignIn): the student types the email they
 *   paid with; server side app/api/hackathon/elemental/account/
 * The student types or pastes 6 digits and lands on the hackathon home,
 * signed in and linked.
 */

type Phase = "idle" | "entering" | "checking" | "done";

// DRAFT copy
const ASK_LINE = `ทักไลน์ ${SHIFT_PAYMENT.lineId}`;
const ERROR_COPY: Record<string, string> = {
  rate_limited: "ขอรหัสหรือกรอกรหัสบ่อยเกินไป รอสักครู่แล้วลองใหม่",
  wrong: "รหัสไม่ตรง ลองดูอีกที",
  expired: "รหัสนี้หมดเวลาแล้ว กดส่งรหัสใหม่",
  taken: `การสมัครนี้เชื่อมกับอีกบัญชีไปแล้ว ถ้าไม่ใช่บัญชีของเรา ${ASK_LINE}`,
  linked_discord: "การสมัครนี้เข้าด้วย Discord ไว้แล้ว กดเข้าด้วย Discord แล้วใช้ Discord บัญชีเดิม",
  not_paid: "ใช้ได้หลังสลิปผ่านแล้ว",
  no_email: `ไม่พบอีเมลของการสมัครนี้ ${ASK_LINE}`,
  invalid: "อีเมลนี้ดูไม่ถูก ลองพิมพ์ใหม่",
};
const FALLBACK_ERROR = `ไม่สำเร็จ ลองอีกครั้ง หรือ${ASK_LINE}`;

export const HOME_PATH = "/hackathon/elemental/home";

/** Where a server may send the browser after a code: a sign-up page only ("ไม่ใช่ Discord ของคุณ?" from the home). */
const SAFE_NEXT = /^\/hackathon\/join\/[0-9a-f]{32}\?fix=discord$/;

async function post(url: string, body?: unknown): Promise<{ ok: boolean; error?: string; next?: string }> {
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const json = (await res.json().catch(() => ({}))) as { error?: string; next?: unknown };
    return { ok: res.ok, error: json.error, next: typeof json.next === "string" && SAFE_NEXT.test(json.next) ? json.next : undefined };
  } catch {
    return { ok: false };
  }
}

type CodeProps = {
  sendUrl: string;
  verifyUrl: string;
  /** Sent with both requests (the home's sign-in sends the typed email). */
  body?: Record<string, string>;
  /** The line over the box, e.g. "ส่งรหัส 6 หลักไปที่ bu•••@gmail.com แล้ว". */
  sentLine: React.ReactNode;
  /** Where to go once linked. */
  doneHref: string;
  /** The idle link; without it the code is sent as soon as this shows. */
  startLabel?: string;
  /** Words to show instead of the shared ones, by error code. */
  errorCopy?: Partial<Record<string, string>>;
  /** Told the error code of each failed send or check. */
  onError?: (code: string) => void;
  demo?: boolean;
};

/** Ask for a code, then take 6 digits (typed or pasted) and check them. */
export function EmailCode({ sendUrl, verifyUrl, body, sentLine, doneHref, startLabel, errorCopy, onError, demo }: CodeProps) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const autoSent = useRef(false);

  function fail(code: string | undefined) {
    setError(errorCopy?.[code ?? ""] ?? ERROR_COPY[code ?? ""] ?? FALLBACK_ERROR);
    if (code) onError?.(code);
  }

  async function send() {
    setError(null);
    setSending(true);
    const res = demo ? { ok: true } : await post(sendUrl, body);
    setSending(false);
    // On a failed resend the box stays open: the earlier code may still work.
    if (!res.ok) {
      fail(res.error);
      return;
    }
    setCode("");
    setPhase("entering");
    requestAnimationFrame(() => input.current?.focus());
  }

  useEffect(() => {
    if (startLabel || autoSent.current) return;
    autoSent.current = true;
    void send();
    // Once, when shown without a start link.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function check(value: string) {
    setError(null);
    setPhase("checking");
    if (demo) {
      window.location.assign(doneHref);
      return;
    }
    const res = await post(verifyUrl, { ...body, code: value });
    if (res.ok) {
      setPhase("done");
      window.location.assign(res.next ?? doneHref);
      return;
    }
    fail(res.error);
    setPhase("entering");
    if (res.error === "wrong") setCode("");
    requestAnimationFrame(() => input.current?.focus());
  }

  function onChange(raw: string) {
    const digits = raw.replace(/\D/g, "").slice(0, 6);
    setCode(digits);
    if (digits.length === 6 && phase === "entering") void check(digits);
  }

  if (phase === "idle") {
    return (
      <div className="space-y-2 text-center">
        {startLabel ? (
          <button type="button" onClick={send} disabled={sending} aria-busy={sending} className="text-sm underline underline-offset-4" style={{ color: EL.inkSoft }}>
            {sending ? "กำลังส่งรหัส…" : startLabel}
          </button>
        ) : (
          <p className="text-sm" style={{ color: EL.inkSoft }}>
            {sending ? "กำลังส่งรหัส…" : null}
          </p>
        )}
        {error && (
          <p className="text-sm" style={{ color: EL.flame }} role="alert">
            {error}
          </p>
        )}
      </div>
    );
  }

  return (
    <form
      className="space-y-3 rounded-xl p-4"
      style={{ boxShadow: `inset 0 0 0 1px rgba(29,33,31,0.18)` }}
      onSubmit={(e) => {
        e.preventDefault();
        if (code.length === 6) void check(code);
      }}
    >
      <label htmlFor="account-code" className="block text-sm">
        {sentLine}
      </label>
      <input
        ref={input}
        id="account-code"
        name="code"
        value={code}
        onChange={(e) => onChange(e.target.value)}
        autoComplete="one-time-code"
        inputMode="numeric"
        pattern="[0-9]*"
        maxLength={12}
        disabled={phase !== "entering"}
        placeholder="••••••"
        aria-describedby="account-code-help"
        className="w-full rounded-lg px-4 py-3 text-center text-2xl tracking-[0.4em] outline-none"
        style={{ backgroundColor: "white", boxShadow: `inset 0 0 0 1px ${EL.ink}`, fontVariantNumeric: "tabular-nums" }}
      />
      {error && (
        <p className="text-sm" style={{ color: EL.flame }} role="alert">
          {error}
        </p>
      )}
      <p id="account-code-help" className="flex flex-wrap justify-between gap-2 text-sm" style={{ color: EL.inkSoft }}>
        <span>{phase === "checking" || phase === "done" ? "กำลังเช็กรหัส…" : "ไม่เจออีเมล ลองดูในจดหมายขยะ"}</span>
        <button type="button" onClick={send} className="underline underline-offset-4" disabled={phase !== "entering" || sending}>
          {sending ? "กำลังส่ง…" : "ส่งรหัสใหม่"}
        </button>
      </p>
    </form>
  );
}

/** The pay page's backup to Discord: a code to the sign-up's own email. */
export function EmailCodeStep({ token, maskedEmail, demo }: { token: string; maskedEmail: string; demo?: boolean }) {
  const base = `/api/hackathon/elemental/${token}/account`;
  return (
    <EmailCode
      sendUrl={`${base}/code`}
      verifyUrl={`${base}/verify`}
      // DRAFT copy
      startLabel="ไม่มี Discord? รับรหัสทางอีเมล"
      sentLine={
        <>
          ส่งรหัส 6 หลักไปที่ <span className="font-semibold">{maskedEmail}</span> แล้ว เปิดอีเมลแล้วใส่รหัสตรงนี้
        </>
      }
      doneHref={demo ? `${HOME_PATH}/demo?phase=before&step=discord` : HOME_PATH}
      demo={demo}
    />
  );
}
