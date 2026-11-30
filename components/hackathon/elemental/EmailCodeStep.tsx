"use client";

import { useRef, useState } from "react";

import { EL } from "@/components/hackathon/poster/elemental/brand";
import { SHIFT_PAYMENT } from "@/lib/content/shift-cohort";

/**
 * "No Discord? Get a code by email": the backup way to make the account on a
 * paid sign-up page. The code goes to the email the sign-up was made with
 * (shown masked); the student types or pastes 6 digits and the page reloads
 * signed in and linked. Server side: app/api/hackathon/elemental/[token]/account/.
 */

type Phase = "idle" | "entering" | "checking" | "done";

const ASK_LINE = `ทักไลน์ ${SHIFT_PAYMENT.lineId}`;
const ERROR_COPY: Record<string, string> = {
  rate_limited: "ขอรหัสหรือลองบ่อยไปหน่อย รอสักครู่แล้วลองใหม่",
  wrong: "รหัสไม่ตรง ลองดูอีกที",
  expired: "รหัสนี้หมดเวลาแล้ว กดส่งรหัสใหม่",
  taken: `การสมัครนี้เชื่อมกับอีกบัญชีไปแล้ว ถ้าไม่ใช่เรา ${ASK_LINE}`,
  not_paid: "ใช้ได้หลังสลิปผ่านแล้ว",
  no_email: `ไม่พบอีเมลของการสมัครนี้ ${ASK_LINE}`,
};
const FALLBACK_ERROR = `ไม่สำเร็จ ลองอีกครั้ง หรือ${ASK_LINE}`;

async function post(url: string, body?: unknown): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const json = (await res.json().catch(() => ({}))) as { error?: string };
    return { ok: res.ok, error: json.error };
  } catch {
    return { ok: false };
  }
}

export function EmailCodeStep({ token, maskedEmail, demo }: { token: string; maskedEmail: string; demo?: boolean }) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const base = `/api/hackathon/elemental/${token}/account`;

  async function send() {
    setError(null);
    setSending(true);
    const res = demo ? { ok: true } : await post(`${base}/code`);
    setSending(false);
    // On a failed resend the box stays open: the earlier code may still work.
    if (!res.ok) {
      setError(ERROR_COPY[res.error ?? ""] ?? FALLBACK_ERROR);
      return;
    }
    setCode("");
    setPhase("entering");
    requestAnimationFrame(() => input.current?.focus());
  }

  async function check(value: string) {
    setError(null);
    setPhase("checking");
    if (demo) {
      window.location.assign("/hackathon/join/demo?state=paid&account=email");
      return;
    }
    const res = await post(`${base}/verify`, { code: value });
    if (res.ok) {
      setPhase("done");
      // Reload without ?discord=…: the page now shows the hackathon home.
      window.location.assign(window.location.pathname);
      return;
    }
    setError(ERROR_COPY[res.error ?? ""] ?? FALLBACK_ERROR);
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
        <button
          type="button"
          onClick={send}
          disabled={sending}
          aria-busy={sending}
          className="text-sm underline underline-offset-4"
          style={{ color: EL.inkSoft }}
        >
          {sending ? "กำลังส่งรหัส…" : "ไม่มี Discord? รับรหัสทางอีเมล"}
        </button>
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
        ส่งรหัส 6 หลักไปที่ <span className="font-semibold">{maskedEmail}</span> แล้ว เปิดอีเมลแล้วใส่รหัสตรงนี้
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
