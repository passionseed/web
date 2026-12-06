"use client";

/**
 * A mentor's own profile: photo, specialty, bio and open hours. In the
 * Elemental owner pages' look (OwnerFrame). Elemental has one kind of mentor
 * and no weekly cap, so the first edition's session-type and hours-per-week
 * choices are not shown; the saved values are sent back unchanged.
 */

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { OwnerFrame } from "@/components/hackathon/elemental/owner-kit/OwnerFrame";
import MentorAvailabilityGrid from "@/components/hackathon/mentor/MentorAvailabilityGrid";
import { FIELD, FIELD_CLASS, FieldLabel, LineSteps, Notice, PrimaryButton, SOCIAL_FIELDS, Section } from "@/components/hackathon/mentor/mentor-ui";
import { EL } from "@/components/hackathon/poster/elemental/brand";
import type { MentorProfile, MentorAvailabilitySlot, MentorSessionType } from "@/types/mentor";

type Slot = { day_of_week: number; hour: number; minute: number };

const PROFILE_FIELDS: Array<{
  name: "full_name" | "nickname" | "profession" | "institution";
  label: string;
  hint: string;
}> = [
  { name: "full_name", label: "ชื่อ-นามสกุล", hint: "Full name" },
  { name: "nickname", label: "ชื่อเล่น", hint: "Nickname · นักเรียนเรียกคุณด้วยชื่อนี้" },
  { name: "profession", label: "ความถนัด", hint: "Specialty" },
  { name: "institution", label: "มหาวิทยาลัย หรือที่ทำงาน", hint: "University or workplace" },
];


export default function MentorProfilePage() {
  const router = useRouter();
  const [mentor, setMentor] = useState<MentorProfile | null>(null);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [loading, setLoading] = useState(false);
  const [photoLoading, setPhotoLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [lineCode, setLineCode] = useState("");
  const [lineConnecting, setLineConnecting] = useState(false);
  const [lineSuccess, setLineSuccess] = useState(false);
  const [lineError, setLineError] = useState("");
  const [form, setForm] = useState({
    full_name: "",
    nickname: "",
    profession: "",
    institution: "",
    bio: "",
    session_type: "healthcare" as MentorSessionType,
    instagram_url: "",
    linkedin_url: "",
    website_url: "",
    max_hours_per_week: "4",
  });

  useEffect(() => {
    fetch("/api/hackathon/mentor/me")
      .then((r) => r.json())
      .then((data) => {
        if (!data.mentor) {
          router.replace("/hackathon/mentor/login");
          return;
        }
        const m: MentorProfile = data.mentor;
        setMentor(m);
        // The sign-up page sends ?line=failed when the LINE code typed there didn't connect.
        if (!m.line_user_id && new URLSearchParams(window.location.search).get("line") === "failed") {
          setLineError("โค้ด LINE ที่กรอกตอนสมัครใช้ไม่ได้หรือหมดอายุ ขอโค้ดใหม่แล้วลองอีกครั้ง");
        }
        setForm({
          full_name: m.full_name,
          nickname: m.nickname ?? "",
          profession: m.profession,
          institution: m.institution,
          bio: m.bio,
          session_type: m.session_type,
          instagram_url: m.instagram_url ?? "",
          linkedin_url: m.linkedin_url ?? "",
          website_url: m.website_url ?? "",
          max_hours_per_week: String(m.max_hours_per_week ?? 4),
        });
      })
      .catch(() => router.replace("/hackathon/mentor/login"));

    fetch("/api/hackathon/mentor/availability")
      .then((r) => r.json())
      .then((data) => {
        setSlots(
          (data.slots ?? []).map((s: MentorAvailabilitySlot) => ({
            day_of_week: s.day_of_week,
            hour: s.hour,
            minute: s.minute ?? 0,
          }))
        );
      });
  }, [router]);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
    setError("");
    setSuccess("");
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoLoading(true);
    setError("");
    try {
      const fd = new FormData();
      fd.append("photo", file);
      const res = await fetch("/api/hackathon/mentor/photo", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "อัปโหลดรูปไม่สำเร็จ (Upload failed)");
        return;
      }
      setMentor(data.mentor);
    } catch {
      setError("อัปโหลดรูปไม่สำเร็จ (Upload failed)");
    } finally {
      setPhotoLoading(false);
    }
  };

  const handleConnectLine = async () => {
    if (!lineCode.trim()) return;
    setLineConnecting(true);
    setLineError("");
    try {
      const res = await fetch("/api/hackathon/mentor/line-connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: lineCode.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "เชื่อมต่อไม่สำเร็จ");
      setLineSuccess(true);
      setLineCode("");
      const meRes = await fetch("/api/hackathon/mentor/me");
      const meData = await meRes.json();
      if (meData.mentor) setMentor(meData.mentor);
    } catch (err) {
      setLineError(err instanceof Error ? err.message : "เชื่อมต่อไม่สำเร็จ");
    } finally {
      setLineConnecting(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    setSuccess("");
    try {
      const profileRes = await fetch("/api/hackathon/mentor/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          max_hours_per_week: form.max_hours_per_week
            ? parseFloat(form.max_hours_per_week)
            : null,
        }),
      });
      if (!profileRes.ok) {
        const d = await profileRes.json();
        setError(d.error || "บันทึกโปรไฟล์ไม่สำเร็จ (Failed to save profile)");
        return;
      }

      const availRes = await fetch("/api/hackathon/mentor/availability", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slots }),
      });
      if (!availRes.ok) {
        const d = await availRes.json();
        setError(d.error || "บันทึกเวลาไม่สำเร็จ (Failed to save availability)");
        return;
      }

      setSuccess("บันทึกแล้ว (Saved)");
    } catch {
      setError("มีบางอย่างผิดพลาด ลองใหม่อีกครั้ง (Something went wrong)");
    } finally {
      setLoading(false);
    }
  };

  if (!mentor) {
    return (
      <OwnerFrame tag="Mentor">
        <p className="mt-12 text-[18px]" style={{ fontWeight: 300, color: EL.creamSoft }} role="status">
          กำลังโหลด
        </p>
      </OwnerFrame>
    );
  }

  return (
    <OwnerFrame tag="Mentor">
      <Link href="/hackathon/mentor/dashboard" className="mt-10 inline-flex min-h-[44px] items-center text-[16px] underline underline-offset-4" style={{ fontWeight: 300, color: EL.creamSoft }}>
        ← Dashboard
      </Link>
      <h1 className="mt-2 text-[40px] leading-[1.15] sm:text-[60px]" style={{ fontWeight: 200 }}>
        โปรไฟล์ Mentor
      </h1>
      <p className="mt-3 max-w-[560px] text-[18px] leading-[1.6]" style={{ fontWeight: 300, color: EL.creamSoft }}>
        ใส่รูป ความถนัด และเวลาที่สะดวก ทีมนักเรียนจะเห็นโปรไฟล์นี้เมื่อทีมงานอนุมัติแล้ว
      </p>

      <form onSubmit={handleSave}>
        {/* Photo and basic info */}
        <div className="mt-8 flex flex-col gap-6 sm:flex-row sm:items-start sm:gap-8">
          <div className="flex-none">
            <label className="block cursor-pointer">
              <span className="relative flex h-32 w-32 items-center justify-center overflow-hidden" style={{ border: `1px solid ${mentor.photo_url ? EL.cream : "rgba(243,239,230,0.45)"}`, background: "rgba(30,28,26,0.6)" }}>
                {mentor.photo_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={mentor.photo_url} alt="รูปโปรไฟล์" className="h-full w-full object-cover" />
                ) : (
                  <span className="px-2 text-center text-[15px]" style={{ fontWeight: 300, color: EL.creamSoft }}>
                    ยังไม่มีรูป
                  </span>
                )}
                {photoLoading && (
                  <span className="absolute inset-0 flex items-center justify-center text-[15px]" style={{ background: "rgba(30,28,26,0.8)", color: EL.cream }}>
                    กำลังอัปโหลด
                  </span>
                )}
              </span>
              <span className="mt-2 inline-flex min-h-[44px] items-center text-[16px] underline underline-offset-4" style={{ fontWeight: 400 }}>
                {mentor.photo_url ? "เปลี่ยนรูป" : "อัปโหลดรูป"}
              </span>
              <input type="file" accept="image/*" onChange={handlePhotoUpload} className="sr-only" />
            </label>
            <p className="text-[15px]" style={{ fontWeight: 300, color: EL.creamSoft }}>
              ไม่เกิน 5MB
            </p>
          </div>

          <div className="grid min-w-0 flex-1 gap-4">
            {PROFILE_FIELDS.map((f) => (
              <label key={f.name} className="block">
                <FieldLabel hint={f.hint}>{f.label}</FieldLabel>
                <input name={f.name} type="text" value={form[f.name]} onChange={handleChange} required={f.name !== "nickname"} maxLength={f.name === "nickname" ? 40 : undefined} className={FIELD_CLASS} style={FIELD} />
              </label>
            ))}
            <label className="block">
              <FieldLabel hint="Short bio">แนะนำตัวสั้น ๆ</FieldLabel>
              <textarea name="bio" value={form.bio} onChange={handleChange} rows={3} className={`${FIELD_CLASS} resize-none`} style={FIELD} />
            </label>
          </div>
        </div>

        <Section
          title="เวลาที่สะดวก"
          lead="Elemental: ทีมนักเรียนจองได้เฉพาะช่องวันอาทิตย์ จันทร์ อังคาร และพุธ คือ 6 ถึง 9 ธ.ค. ช่องละ 30 นาที (Teams book your Sun to Wed slots, 6 to 9 Dec. Your profile shows once staff approve it.)"
        >
          <MentorAvailabilityGrid slots={slots} onChange={setSlots} look="elemental" />
        </Section>

        <Section title="แจ้งเตือนทาง LINE">
          {mentor.line_user_id ? (
            <p className="text-[17px]" style={{ color: EL.toxicCyan }}>
              ✓ เชื่อมต่อ LINE แล้ว
            </p>
          ) : (
            <>
              <LineSteps />

              {lineSuccess && (
                <p className="mt-3 text-[17px]" style={{ color: EL.toxicCyan }} role="status">
                  ✓ เชื่อมต่อสำเร็จ
                </p>
              )}
              {lineError && (
                <div className="mt-3">
                  <Notice tone="error">{lineError}</Notice>
                </div>
              )}

              <div className="mt-4 flex max-w-[480px] gap-2">
                <input
                  value={lineCode}
                  onChange={(e) => setLineCode(e.target.value.toUpperCase())}
                  placeholder="โค้ด 6 หลัก เช่น A3F9B2"
                  aria-label="โค้ดจาก LINE"
                  maxLength={6}
                  className={`${FIELD_CLASS} !mt-0 flex-1 tracking-[0.1em]`}
                  style={FIELD}
                />
                <button
                  type="button"
                  onClick={handleConnectLine}
                  disabled={lineConnecting || lineCode.length < 6}
                  className={`min-h-[48px] flex-none px-5 text-[17px] ${lineConnecting || lineCode.length < 6 ? "opacity-40" : ""}`}
                  style={{ border: `1px solid ${EL.cream}`, color: EL.cream, fontWeight: 400 }}
                >
                  {lineConnecting ? "กำลังเชื่อมต่อ" : "เชื่อมต่อ"}
                </button>
              </div>
            </>
          )}
        </Section>

        <Section title="ลิงก์ของคุณ" lead="ไม่บังคับ (Optional)">
          <div className="grid max-w-[640px] gap-4">
            {SOCIAL_FIELDS.map((f) => (
              <label key={f.name} className="block">
                <FieldLabel>{f.label}</FieldLabel>
                <input name={f.name} type="url" value={form[f.name]} onChange={handleChange} placeholder={f.placeholder} className={FIELD_CLASS} style={FIELD} />
              </label>
            ))}
          </div>
        </Section>

        <div className="mt-10 max-w-[640px]">
          {error && (
            <div className="mb-4">
              <Notice tone="error">{error}</Notice>
            </div>
          )}
          {success && (
            <div className="mb-4">
              <Notice tone="done">{success}</Notice>
            </div>
          )}
          <PrimaryButton type="submit" busy={loading}>
            {loading ? "กำลังบันทึก" : "บันทึกโปรไฟล์"}
          </PrimaryButton>
        </div>
      </form>
    </OwnerFrame>
  );
}
