"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CircleCheck, Loader2 } from "lucide-react";

import { EL } from "@/components/hackathon/poster/elemental/brand";
import { submitHandIn } from "@/app/hackathon/join/[token]/research-actions";
import type { HandIn } from "@/lib/supabase/hackathon-research";

import { ErrorText, Muted, fieldClass, fieldStyle, filled, primaryClass } from "./ui";

/** The team's hand-in. Any teammate may save it; the latest save wins. */
export function HandInForm({ token, existing, demo }: { token: string; existing: HandIn | null; demo?: boolean }) {
  const router = useRouter();
  const [projectName, setProjectName] = useState(existing?.projectName ?? "");
  const [videoUrl, setVideoUrl] = useState(existing?.videoUrl ?? "");
  const [description, setDescription] = useState(existing?.description ?? "");
  const [prototypeUrl, setPrototypeUrl] = useState(existing?.prototypeUrl ?? "");
  const [saved, setSaved] = useState(Boolean(existing));
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function submit() {
    setError(null);
    if (demo) {
      setSaved(true);
      return;
    }
    startTransition(async () => {
      const result = await submitHandIn({ token, projectName, videoUrl, description, prototypeUrl });
      if (result.ok) {
        setSaved(true);
        router.refresh();
      } else setError(result.error);
    });
  }

  const field = (label: string, input: React.ReactNode, hint?: string) => (
    <label className="block space-y-2">
      <span className="text-[15px] font-semibold">{label}</span>
      {hint && <Muted>{hint}</Muted>}
      {input}
    </label>
  );

  return (
    <div className="space-y-5">
      {field(
        "ชื่อผลงาน",
        <input value={projectName} onChange={(e) => { setProjectName(e.target.value); setSaved(false); }} maxLength={80} className={fieldClass} style={fieldStyle} />,
      )}
      {field(
        "ลิงก์คลิป",
        <input value={videoUrl} onChange={(e) => { setVideoUrl(e.target.value); setSaved(false); }} inputMode="url" placeholder="https://" className={fieldClass} style={fieldStyle} />,
        "YouTube แบบสาธารณะหรือไม่เป็นสาธารณะ (Unlisted) หรือ Google Drive ที่เปิดให้ทุกคนที่มีลิงก์ดูได้",
      )}
      {field(
        "ผลงานทำอะไร ให้ใคร",
        <textarea value={description} onChange={(e) => { setDescription(e.target.value); setSaved(false); }} rows={4} maxLength={800} className={fieldClass} style={fieldStyle} />,
      )}
      {field(
        "ลิงก์ผลงาน (ถ้ามี)",
        <input value={prototypeUrl} onChange={(e) => { setPrototypeUrl(e.target.value); setSaved(false); }} inputMode="url" placeholder="https://" className={fieldClass} style={fieldStyle} />,
        "เว็บ แอป หรือหน้าที่ลองใช้ได้",
      )}
      <button type="button" onClick={submit} disabled={pending} aria-busy={pending} className={`${primaryClass} w-full`} style={filled}>
        {pending && <Loader2 className="h-5 w-5 motion-safe:animate-spin" aria-hidden="true" />}
        {existing ? "บันทึกการแก้ไข" : "ส่งผลงาน"}
      </button>
      {saved && !pending && (
        <p className="flex items-center gap-2 font-semibold" role="status">
          <CircleCheck className="h-5 w-5" style={{ color: EL.flame }} aria-hidden="true" />
          ส่งแล้ว แก้ได้จนถึงเวลาปิดรับ
        </p>
      )}
      {error && <ErrorText>{error}</ErrorText>}
    </div>
  );
}
