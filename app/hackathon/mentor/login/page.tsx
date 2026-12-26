"use client";

/** Mentor login, in the Elemental owner pages' look (OwnerFrame). */

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { OwnerFrame } from "@/components/hackathon/elemental/owner-kit/OwnerFrame";
import { FIELD, FIELD_CLASS, FieldLabel, Notice, PrimaryButton } from "@/components/hackathon/mentor/mentor-ui";
import { EL } from "@/components/hackathon/poster/elemental/brand";
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";

export default function MentorLoginPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({ email: "", password: "" });

  // Already signed in: skip the form and go straight to the dashboard.
  useEffect(() => {
    fetch("/api/hackathon/mentor/me")
      .then((r) => (r.ok ? router.replace("/hackathon/mentor/dashboard") : undefined))
      .catch(() => undefined);
  }, [router]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
    setError("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/hackathon/mentor/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "เข้าสู่ระบบไม่สำเร็จ (Login failed)");
        return;
      }
      router.push("/hackathon/mentor/dashboard");
    } catch {
      setError("มีบางอย่างผิดพลาด ลองใหม่อีกครั้ง (Something went wrong)");
    } finally {
      setLoading(false);
    }
  };

  return (
    <OwnerFrame tag="Mentor">
      <h1 className="mt-12 text-[40px] leading-[1.15] sm:text-[60px]" style={{ fontWeight: 200 }}>
        เข้าสู่ระบบ Mentor
      </h1>
      <p className="mt-3 max-w-[560px] text-[18px] leading-[1.6]" style={{ fontWeight: 300, color: EL.creamSoft }}>
        สำหรับ Mentor ของ <span style={{ fontStyle: "italic" }}>{ELEMENTAL.edition}</span> Hackathon ดูการจองของทีม แก้โปรไฟล์และเวลาที่สะดวกได้ที่นี่
      </p>

      <form onSubmit={handleSubmit} className="mt-8 max-w-[560px]">
        <div className="grid gap-4">
          <label className="block">
            <FieldLabel hint="Email">อีเมล</FieldLabel>
            <input name="email" type="email" value={form.email} onChange={handleChange} required autoComplete="email" inputMode="email" className={FIELD_CLASS} style={FIELD} />
          </label>
          <label className="block">
            <FieldLabel hint="Password">รหัสผ่าน</FieldLabel>
            <input name="password" type="password" value={form.password} onChange={handleChange} required autoComplete="current-password" className={FIELD_CLASS} style={FIELD} />
          </label>
        </div>

        {error && (
          <div className="mt-6">
            <Notice tone="error">{error}</Notice>
          </div>
        )}

        <PrimaryButton type="submit" busy={loading} className="mt-6">
          {loading ? "กำลังเข้าสู่ระบบ" : "เข้าสู่ระบบ"}
        </PrimaryButton>
      </form>

      <p className="mt-6 text-[16px] leading-[1.6]" style={{ fontWeight: 300, color: EL.creamSoft }}>
        ยังไม่เคยสมัคร{" "}
        <Link href="/hackathon/mentor/register" className="inline-flex min-h-[44px] items-center underline underline-offset-4" style={{ color: EL.cream, fontWeight: 400 }}>
          สมัครเป็น Mentor ที่นี่ (Register)
        </Link>
      </p>
    </OwnerFrame>
  );
}
