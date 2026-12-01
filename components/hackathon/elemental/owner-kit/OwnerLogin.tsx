"use client";

import { useState, type FormEvent } from "react";

import { EL } from "@/components/hackathon/poster/elemental/brand";

import { FIELD, FIELD_CLASS } from "./OwnerConfirm";

/** Email in, login link out. Says the same thing whether or not the email belongs to an owner. */
export function OwnerLogin({ expired, onRegister }: { expired: boolean; onRegister?: () => void }) {
  const [email, setEmail] = useState("");
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function send(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/hackathon/elemental/owner-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(typeof data.error === "string" && data.error !== "forbidden" ? data.error : "ส่งไม่สำเร็จ ลองอีกครั้ง");
      setSentTo(email.trim());
    } catch (err) {
      setError(err instanceof Error ? err.message : "ส่งไม่สำเร็จ ลองอีกครั้ง");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-8 max-w-[560px]">
      {expired && (
        <p className="mb-6 px-4 py-3 text-[17px]" style={{ border: `1px solid ${EL.flame}`, color: EL.cream, fontWeight: 300 }} role="alert">
          ลิงก์นี้หมดอายุหรือใช้ไม่ได้แล้ว ขอลิงก์ใหม่ได้ข้างล่าง
        </p>
      )}
      {sentTo ? (
        <div className="px-4 py-3" style={{ border: `1px solid ${EL.toxicCyan}` }} role="status">
          <p className="text-[18px]" style={{ color: EL.toxicCyan, fontWeight: 400 }}>
            ถ้า {sentTo} เป็นอีเมลที่ลงทะเบียนไว้ เราส่งลิงก์เข้าระบบไปแล้ว
          </p>
          <p className="mt-1 text-[16px]" style={{ fontWeight: 300, color: EL.creamSoft }}>
            เช็กกล่องจดหมาย รวมถึงโฟลเดอร์ Junk หรือ Spam ลิงก์ใช้ได้ 30 นาที
          </p>
          <button type="button" onClick={() => setSentTo(null)} className="mt-2 min-h-[44px] text-[16px] underline underline-offset-4" style={{ fontWeight: 300 }}>
            ใช้อีเมลอื่น
          </button>
        </div>
      ) : (
        <form onSubmit={send}>
          <label className="block">
            <span className="text-[18px]" style={{ fontWeight: 400 }}>อีเมล</span>{" "}
            <span className="text-[15px]" style={{ fontWeight: 300, color: EL.creamSoft }}>อีเมลที่ใช้ลงทะเบียนหรือยืนยันเป็นเจ้าของโจทย์</span>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              maxLength={200}
              autoComplete="email"
              inputMode="email"
              className={FIELD_CLASS}
              style={FIELD}
            />
          </label>
          {error && (
            <p className="mt-3 text-[17px]" style={{ color: EL.flame, fontWeight: 400 }} role="alert">
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={busy}
            aria-busy={busy}
            className={`mt-4 min-h-[56px] w-full px-5 py-4 ${busy ? "opacity-40" : ""}`}
            style={{ background: EL.cream, color: EL.ink, fontSize: 20, fontWeight: 400 }}
          >
            {busy ? "กำลังส่ง" : "ส่งลิงก์เข้าระบบทางอีเมล"}
          </button>
        </form>
      )}
      {onRegister && (
        <p className="mt-6 text-[16px] leading-[1.6]" style={{ fontWeight: 300, color: EL.creamSoft }}>
          ยังไม่เคยลงทะเบียน{" "}
          <button type="button" onClick={onRegister} className="min-h-[44px] underline underline-offset-4" style={{ color: EL.cream, fontWeight: 400 }}>
            ลงทะเบียนที่นี่
          </button>
        </p>
      )}
    </div>
  );
}
