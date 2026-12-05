"use client";

/**
 * Sign-up for university-level mentors (Elemental, reopened 2026-12-05).
 * Problem owners use /hackathon/elemental/owner instead. After this they land
 * on /hackathon/mentor/profile to add a photo and open hours; teams see them
 * once staff approve the profile. Drawn in the owner pages' look (OwnerFrame).
 *
 * The LINE code and the links are optional. They are saved right after the
 * account exists (the sign-up sets the mentor session), through the same
 * routes the profile page uses.
 */

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { OwnerFrame } from "@/components/hackathon/elemental/owner-kit/OwnerFrame";
import { FIELD, FIELD_CLASS, FieldLabel, LineSteps, Notice, PrimaryButton, SOCIAL_FIELDS, Section } from "@/components/hackathon/mentor/mentor-ui";
import { EL } from "@/components/hackathon/poster/elemental/brand";
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";

const FIELDS: Array<{
  name: "full_name" | "email" | "password" | "profession" | "institution" | "bio";
  label: string;
  hint?: string;
  type?: string;
  autoComplete?: string;
  multiline?: boolean;
  placeholder?: string;
  required?: boolean;
  wide?: boolean;
}> = [
  { name: "full_name", label: "ชื่อ-นามสกุล", hint: "Full name", autoComplete: "name", required: true },
  { name: "email", label: "อีเมล", hint: "Email", type: "email", autoComplete: "email", required: true },
  { name: "password", label: "รหัสผ่าน", hint: "อย่างน้อย 8 ตัว · Password", type: "password", autoComplete: "new-password", required: true },
  { name: "institution", label: "มหาวิทยาลัย หรือที่ทำงาน", hint: "University or workplace", autoComplete: "organization" },
  {
    name: "profession",
    label: "ความถนัด",
    hint: "Specialty",
    placeholder: "Data science, UX research, ธุรกิจเพื่อสังคม",
    required: true,
    wide: true,
  },
  {
    name: "bio",
    label: "แนะนำตัวสั้น ๆ",
    hint: "Short bio",
    multiline: true,
    placeholder: "เคยทำอะไร ช่วยทีมเรื่องไหนได้บ้าง",
    wide: true,
  },
];

export default function MentorRegisterPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    full_name: "",
    email: "",
    password: "",
    profession: "",
    institution: "",
    bio: "",
  });
  const [links, setLinks] = useState({ instagram_url: "", linkedin_url: "", website_url: "" });
  const [lineCode, setLineCode] = useState("");

  /** Saves the optional extras on the new account. Returns false only when a typed LINE code didn't connect. */
  const saveExtras = async (): Promise<boolean> => {
    const filled = Object.fromEntries(Object.entries(links).filter(([, v]) => v.trim()).map(([k, v]) => [k, v.trim()]));
    if (Object.keys(filled).length > 0) {
      // A link that fails to save is not worth stopping for: the profile page has the same fields.
      await fetch("/api/hackathon/mentor/me", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(filled) }).catch(() => null);
    }
    if (!lineCode.trim()) return true;
    const res = await fetch("/api/hackathon/mentor/line-connect", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: lineCode.trim() }),
    }).catch(() => null);
    return Boolean(res?.ok);
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
    setError("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/hackathon/mentor/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "สมัครไม่สำเร็จ (Registration failed)");
        return;
      }
      const lineOk = await saveExtras();
      router.push(lineOk ? "/hackathon/mentor/profile" : "/hackathon/mentor/profile?line=failed");
    } catch {
      setError("มีบางอย่างผิดพลาด ลองใหม่อีกครั้ง (Something went wrong)");
    } finally {
      setLoading(false);
    }
  };

  return (
    <OwnerFrame tag="Mentor">
      <h1 className="mt-12 text-[40px] leading-[1.15] sm:text-[60px]" style={{ fontWeight: 200 }}>
        สมัครเป็น Mentor
      </h1>
      <p className="mt-3 max-w-[560px] text-[18px] leading-[1.6]" style={{ fontWeight: 300, color: EL.creamSoft }}>
        <span style={{ fontStyle: "italic" }}>{ELEMENTAL.edition}</span> Hackathon, 6 ถึง 9 ธ.ค. ทีมนักเรียนจองเวลาคุยกับคุณออนไลน์ทั้งทีม หลังสมัคร ใส่รูปและเวลาที่สะดวกได้ในหน้าถัดไป
      </p>

      <form onSubmit={handleSubmit} className="mt-8 max-w-[640px]">
        <div className="grid gap-4 sm:grid-cols-2">
          {FIELDS.map((f) => (
            <label key={f.name} className={`block ${f.wide ? "sm:col-span-2" : ""}`}>
              <FieldLabel hint={f.hint}>{f.label}</FieldLabel>
              {f.multiline ? (
                <textarea name={f.name} value={form[f.name]} onChange={handleChange} placeholder={f.placeholder} rows={3} className={`${FIELD_CLASS} resize-none`} style={FIELD} />
              ) : (
                <input
                  name={f.name}
                  type={f.type ?? "text"}
                  value={form[f.name]}
                  onChange={handleChange}
                  placeholder={f.placeholder}
                  required={f.required}
                  minLength={f.name === "password" ? 8 : undefined}
                  autoComplete={f.autoComplete}
                  className={FIELD_CLASS}
                  style={FIELD}
                />
              )}
            </label>
          ))}
        </div>

        <Section title="แจ้งเตือนทาง LINE" lead="รับข้อความเมื่อมีทีมจอง และเตือนก่อนถึงเวลา 1 ชั่วโมง">
          <LineSteps />
          <input
            value={lineCode}
            onChange={(e) => setLineCode(e.target.value.toUpperCase())}
            placeholder="โค้ด 6 หลัก เช่น A3F9B2"
            aria-label="โค้ดจาก LINE"
            maxLength={6}
            autoComplete="off"
            className={`${FIELD_CLASS} max-w-[320px] tracking-[0.1em]`}
            style={FIELD}
          />
        </Section>

        <Section title="ลิงก์ของคุณ" lead="ไม่บังคับ (Optional)">
          <div className="grid gap-4">
            {SOCIAL_FIELDS.map((f) => (
              <label key={f.name} className="block">
                <FieldLabel>{f.label}</FieldLabel>
                <input
                  name={f.name}
                  type="url"
                  value={links[f.name]}
                  onChange={(e) => setLinks((prev) => ({ ...prev, [f.name]: e.target.value }))}
                  placeholder={f.placeholder}
                  className={FIELD_CLASS}
                  style={FIELD}
                />
              </label>
            ))}
          </div>
        </Section>

        {error && (
          <div className="mt-6">
            <Notice tone="error">{error}</Notice>
          </div>
        )}

        <PrimaryButton type="submit" busy={loading} className="mt-8">
          {loading ? "กำลังสมัคร" : "สมัครเป็น Mentor"}
        </PrimaryButton>
      </form>

      <p className="mt-6 text-[16px] leading-[1.6]" style={{ fontWeight: 300, color: EL.creamSoft }}>
        มีบัญชีแล้ว{" "}
        <Link href="/hackathon/mentor/login" className="inline-flex min-h-[44px] items-center underline underline-offset-4" style={{ color: EL.cream, fontWeight: 400 }}>
          เข้าสู่ระบบ (Log in)
        </Link>
      </p>
    </OwnerFrame>
  );
}
