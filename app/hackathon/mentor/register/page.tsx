"use client";

/**
 * Sign-up for university-level mentors (Elemental, reopened 2026-12-05).
 * Problem owners use /hackathon/elemental/owner instead. After this they land
 * on /hackathon/mentor/profile to add a photo and open hours; teams see them
 * once staff approve the profile. Drawn in the owner pages' look (OwnerFrame).
 *
 * The photo, open hours, LINE code and links are optional here. They are
 * saved right after the account exists (the sign-up sets the mentor session),
 * through the same routes the profile page uses.
 */

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { OwnerFrame } from "@/components/hackathon/elemental/owner-kit/OwnerFrame";
import MentorAvailabilityGrid from "@/components/hackathon/mentor/MentorAvailabilityGrid";
import { FIELD, FIELD_CLASS, FieldLabel, LineSteps, Notice, PrimaryButton, SOCIAL_FIELDS, Section } from "@/components/hackathon/mentor/mentor-ui";
import { EL } from "@/components/hackathon/poster/elemental/brand";
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";

const FIELDS: Array<{
  name: "full_name" | "nickname" | "email" | "password" | "profession" | "institution" | "bio";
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
  { name: "nickname", label: "ชื่อเล่น", hint: "Nickname · นักเรียนเรียกคุณด้วยชื่อนี้", autoComplete: "nickname" },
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

type Slot = { day_of_week: number; hour: number; minute: number };

const PHOTO_MAX_BYTES = 5 * 1024 * 1024;

export default function MentorRegisterPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    full_name: "",
    nickname: "",
    email: "",
    password: "",
    profession: "",
    institution: "",
    bio: "",
  });
  const [links, setLinks] = useState({ instagram_url: "", linkedin_url: "", website_url: "" });
  const [lineCode, setLineCode] = useState("");
  const [slots, setSlots] = useState<Slot[]>([]);
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);

  // The chosen photo is only on this device until the account exists; show it from a local URL.
  useEffect(() => {
    if (!photo) return;
    const url = URL.createObjectURL(photo);
    setPhotoPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  const handlePhotoPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    if (file && file.size > PHOTO_MAX_BYTES) {
      setError("รูปใหญ่เกิน 5MB เลือกรูปที่เล็กกว่านี้ (Photo is over 5MB)");
      e.target.value = "";
      return;
    }
    setError("");
    setPhoto(file);
    if (!file) setPhotoPreview(null);
  };

  /** Saves the optional extras on the new account. Returns false only when a typed LINE code didn't connect. */
  const saveExtras = async (): Promise<boolean> => {
    const filled = Object.fromEntries(Object.entries(links).filter(([, v]) => v.trim()).map(([k, v]) => [k, v.trim()]));
    if (Object.keys(filled).length > 0) {
      // A link that fails to save is not worth stopping for: the profile page has the same fields.
      await fetch("/api/hackathon/mentor/me", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(filled) }).catch(() => null);
    }
    // The photo and hours are the same: a failed save leaves them to redo on the profile page.
    if (photo) {
      const fd = new FormData();
      fd.append("photo", photo);
      await fetch("/api/hackathon/mentor/photo", { method: "POST", body: fd }).catch(() => null);
    }
    if (slots.length > 0) {
      await fetch("/api/hackathon/mentor/availability", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ slots }) }).catch(() => null);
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
        <span style={{ fontStyle: "italic" }}>{ELEMENTAL.edition}</span> Hackathon, 6 ถึง 9 ธ.ค. ทีมนักเรียนจองเวลาคุยกับคุณออนไลน์ทั้งทีม ใส่รูปและเวลาที่สะดวกได้เลยในหน้านี้ แก้ทีหลังได้ทุกเมื่อ
      </p>

      <form onSubmit={handleSubmit} className="mt-8 max-w-[640px]">
        <div className="mb-6">
          <label className="inline-block cursor-pointer">
            <span className="flex h-32 w-32 items-center justify-center overflow-hidden" style={{ border: `1px solid ${photoPreview ? EL.cream : "rgba(243,239,230,0.45)"}`, background: "rgba(30,28,26,0.6)" }}>
              {photoPreview ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={photoPreview} alt="รูปโปรไฟล์ที่เลือก" className="h-full w-full object-cover" />
              ) : (
                <span className="px-2 text-center text-[15px]" style={{ fontWeight: 300, color: EL.creamSoft }}>
                  ยังไม่มีรูป
                </span>
              )}
            </span>
            <span className="mt-2 inline-flex min-h-[44px] items-center text-[16px] underline underline-offset-4" style={{ fontWeight: 400 }}>
              {photoPreview ? "เปลี่ยนรูป" : "เลือกรูปโปรไฟล์"}
            </span>
            <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handlePhotoPick} className="sr-only" />
          </label>
          <p className="text-[15px]" style={{ fontWeight: 300, color: EL.creamSoft }}>
            ทีมนักเรียนเห็นรูปนี้ตอนเลือก Mentor ไม่เกิน 5MB
          </p>
        </div>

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
                  maxLength={f.name === "nickname" ? 40 : undefined}
                  autoComplete={f.autoComplete}
                  className={FIELD_CLASS}
                  style={FIELD}
                />
              )}
            </label>
          ))}
        </div>

        <Section
          title="เวลาที่สะดวก"
          lead="ทีมนักเรียนจองได้เฉพาะช่องวันอาทิตย์ จันทร์ อังคาร และพุธ คือ 6 ถึง 9 ธ.ค. ช่องละ 30 นาที (Teams book your Sun to Wed slots, 6 to 9 Dec.)"
        >
          <MentorAvailabilityGrid slots={slots} onChange={setSlots} look="elemental" />
        </Section>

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
