"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Award, CircleCheck, Film, ImagePlus, Loader2, Upload, X } from "lucide-react";

import { EL } from "@/components/hackathon/poster/elemental/brand";
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { handInUploadUrl, submitHandIn } from "@/app/hackathon/join/[token]/research-actions";
import { HANDIN_UPLOADS, uploadAccept, uploadContentType, uploadProblem, type HandInUploadKind } from "@/lib/hackathon/elemental/handin-uploads";
import { CERTIFICATE_PATH } from "@/lib/hackathon/elemental/research";
import { ELEMENT_EMOJI } from "@/lib/hackathon/elemental/boards-overview";
import type { ElementKey } from "@/components/hackathon/elemental/media";
import type { HandIn } from "@/lib/supabase/hackathon-research";

import { ErrorText, Muted, fieldClass, fieldStyle, filled } from "./ui";

/** A file on the form: `ref` is what the server gets (a new key, or the saved URL). */
type FileRef = { ref: string; preview: string };
type Uploading = { kind: HandInUploadKind; pct: number } | null;

const ACCEPT: Record<HandInUploadKind, string> = {
  video: uploadAccept("video"),
  cover: uploadAccept("cover"),
  screenshot: uploadAccept("screenshot"),
};

/** PUT a file straight to Backblaze with progress. */
function putFile(url: string, file: File, contentType: string, onPct: (pct: number) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.setRequestHeader("Content-Type", contentType);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onPct(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(`upload ${xhr.status}`)));
    xhr.onerror = () => reject(new Error("upload network"));
    xhr.send(file);
  });
}

/** A clip the page can play itself: one uploaded to Backblaze, or picked just now. */
const playable = (url: string) => url.startsWith("blob:") || /backblazeb2\.com\//.test(url);

/**
 * The team's hand-in, gallery style (Angpao, 2026-12-10): Thai required,
 * English optional, the element as the track, a video uploaded to Backblaze,
 * a cover and 1 to 4 screenshots. Any teammate may save it; the latest save wins.
 */
export function HandInForm({
  token,
  existing,
  teamElement,
  demo,
}: {
  token: string;
  existing: HandIn | null;
  teamElement: ElementKey | null;
  demo?: boolean;
}) {
  const router = useRouter();
  const [element, setElement] = useState<string>(teamElement ?? existing?.element ?? "");
  const [projectName, setProjectName] = useState(existing?.projectName ?? "");
  const [projectNameEn, setProjectNameEn] = useState(existing?.projectNameEn ?? "");
  const [problemTh, setProblemTh] = useState(existing?.problemTh ?? "");
  const [problemEn, setProblemEn] = useState(existing?.problemEn ?? "");
  const [description, setDescription] = useState(existing?.description ?? "");
  const [solutionEn, setSolutionEn] = useState(existing?.solutionEn ?? "");
  const [prototypeUrl, setPrototypeUrl] = useState(existing?.prototypeUrl ?? "");
  const [video, setVideo] = useState<FileRef | null>(existing?.videoUrl ? { ref: existing.videoUrl, preview: existing.videoUrl } : null);
  const [cover, setCover] = useState<FileRef | null>(
    existing?.coverImageUrl ? { ref: existing.coverImageUrl, preview: existing.coverImageUrl } : null,
  );
  const [shots, setShots] = useState<FileRef[]>((existing?.screenshotUrls ?? []).map((u) => ({ ref: u, preview: u })));
  const [showEnglish, setShowEnglish] = useState(Boolean(existing?.projectNameEn || existing?.problemEn || existing?.solutionEn));
  const [uploading, setUploading] = useState<Uploading>(null);
  // An older hand-in (a link and a description only) still needs the new parts saved.
  const [saved, setSaved] = useState(Boolean(existing?.problemTh && existing.screenshotUrls.length > 0));
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function edit<T>(set: (v: T) => void, v: T) {
    set(v);
    setSaved(false);
  }

  async function upload(kind: HandInUploadKind, file: File): Promise<FileRef | null> {
    setError(null);
    const contentType = uploadContentType(kind, file);
    const problem = uploadProblem(kind, contentType, file.size);
    if (problem) {
      setError(problem);
      return null;
    }
    const preview = URL.createObjectURL(file);
    setSaved(false);
    if (demo) return { ref: preview, preview };
    setUploading({ kind, pct: 0 });
    try {
      const signed = await handInUploadUrl({ token, kind, contentType, size: file.size });
      if (!signed.ok) {
        setError(signed.error);
        return null;
      }
      await putFile(signed.uploadUrl, file, contentType, (pct) => setUploading({ kind, pct }));
      return { ref: signed.ref, preview };
    } catch {
      setError("อัปโหลดไม่สำเร็จ เช็กอินเทอร์เน็ตแล้วลองใหม่อีกครั้ง");
      return null;
    } finally {
      setUploading(null);
    }
  }

  const missing = [
    !element && "ธาตุ",
    projectName.trim().length < 2 && "ชื่อผลงาน",
    problemTh.trim().length < 10 && "ปัญหา",
    description.trim().length < 20 && "วิธีแก้",
    !video && "คลิป",
    shots.length === 0 && "ภาพหน้าจอ",
  ].filter((m): m is string => Boolean(m));
  const total = 6;

  function submit() {
    setError(null);
    if (missing.length > 0) {
      setError(`ยังขาด: ${missing.join(", ")}`);
      return;
    }
    if (demo) {
      setSaved(true);
      return;
    }
    startTransition(async () => {
      const result = await submitHandIn({
        token,
        projectName,
        projectNameEn,
        element,
        problemTh,
        problemEn,
        description,
        solutionEn,
        prototypeUrl,
        video: video?.ref ?? "",
        cover: cover?.ref ?? "",
        screenshots: shots.map((s) => s.ref),
      });
      if (result.ok) {
        setSaved(true);
        router.refresh();
      } else setError(result.error);
    });
  }

  const busy = pending || uploading !== null;
  const teamElementTh = teamElement ? ELEMENTAL.elements.find((e) => e.key === teamElement)?.th : null;
  const switching = Boolean(teamElement && element && element !== teamElement);

  return (
    <div className="space-y-8 pb-36">
      <Section n={1} title="ธาตุของผลงาน">
        <Muted>
          {teamElement
            ? `ตอนนี้ทีมอยู่ธาตุ${teamElementTh} เปลี่ยนได้ถ้าผลงานเข้ากับธาตุอื่นมากกว่า กรรมการของธาตุที่เลือกจะตัดสินผลงาน`
            : "เลือกธาตุที่ผลงานแก้ปัญหา กรรมการของธาตุนี้จะตัดสินผลงาน"}
        </Muted>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="ธาตุของผลงาน">
          {ELEMENTAL.elements.map((e) => {
            const on = element === e.key;
            return (
              <button
                key={e.key}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => edit(setElement, e.key)}
                className="min-h-11 rounded-full px-4 py-2 text-base font-semibold"
                style={on ? filled : { boxShadow: `inset 0 0 0 1px ${EL.ink}33` }}
              >
                <span aria-hidden="true">{ELEMENT_EMOJI[e.key as ElementKey]}</span> {e.th}
              </button>
            );
          })}
        </div>
        {switching && (
          <p className="text-[15px] font-semibold" style={{ color: EL.ember }} role="status">
            กดส่งแล้ว ทีมจะย้ายจากธาตุ{teamElementTh}ไปธาตุ{ELEMENTAL.elements.find((e) => e.key === element)?.th} ห้องทีมใน Discord ย้ายตามด้วย
          </p>
        )}
      </Section>

      <Section n={2} title="เล่าผลงาน">
        <Field label="ชื่อผลงาน" count={`${projectName.length}/80`}>
          <input value={projectName} onChange={(e) => edit(setProjectName, e.target.value)} maxLength={80} className={fieldClass} style={fieldStyle} />
        </Field>
        <Field label="ปัญหาที่แก้" hint="ใครเจอปัญหาอะไร 1–2 ประโยค" count={`${problemTh.length}/300`}>
          <textarea value={problemTh} onChange={(e) => edit(setProblemTh, e.target.value)} rows={3} maxLength={300} className={fieldClass} style={fieldStyle} />
        </Field>
        <Field label="ผลงานแก้ปัญหาอย่างไร" hint="ทำอะไร ให้ใคร ใช้ยังไง ลองกับคนจริงแล้วเป็นยังไง" count={`${description.length}/1000`}>
          <textarea value={description} onChange={(e) => edit(setDescription, e.target.value)} rows={6} maxLength={1000} className={fieldClass} style={fieldStyle} />
        </Field>
        <button type="button" onClick={() => setShowEnglish((v) => !v)} className="min-h-11 text-[15px] font-semibold underline underline-offset-4">
          {showEnglish ? "ซ่อนภาษาอังกฤษ" : "+ เพิ่มภาษาอังกฤษ (ไม่บังคับ)"}
        </button>
        {showEnglish && (
          <div className="space-y-5">
            <Field label="Project name" count={`${projectNameEn.length}/80`}>
              <input value={projectNameEn} onChange={(e) => edit(setProjectNameEn, e.target.value)} maxLength={80} className={fieldClass} style={fieldStyle} />
            </Field>
            <Field label="Problem" count={`${problemEn.length}/300`}>
              <textarea value={problemEn} onChange={(e) => edit(setProblemEn, e.target.value)} rows={3} maxLength={300} className={fieldClass} style={fieldStyle} />
            </Field>
            <Field label="How it solves it" count={`${solutionEn.length}/1000`}>
              <textarea value={solutionEn} onChange={(e) => edit(setSolutionEn, e.target.value)} rows={5} maxLength={1000} className={fieldClass} style={fieldStyle} />
            </Field>
          </div>
        )}
      </Section>

      <Section n={3} title="คลิปผลงาน">
        <Muted>{HANDIN_UPLOADS.video.labelTh} อัปโหลดจากเครื่องได้เลย ระหว่างอัปโหลดอย่าปิดหน้านี้</Muted>
        {video &&
          (playable(video.preview) ? (
            <video src={video.preview} controls preload="metadata" className="w-full rounded-xl" style={{ backgroundColor: EL.ink }} />
          ) : (
            <p className="text-[15px]">
              คลิปที่ส่งไว้:{" "}
              <a href={video.preview} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4">
                ดูคลิป
              </a>
              <span className="block opacity-70">ใช้คลิปนี้ต่อได้ หรืออัปโหลดไฟล์ใหม่แทน</span>
            </p>
          ))}
        <Picker
          kind="video"
          label={video ? "เปลี่ยนคลิป" : "เลือกไฟล์คลิป"}
          icon={<Film className="h-5 w-5" aria-hidden="true" />}
          uploading={uploading}
          disabled={busy}
          onFile={async (f) => {
            const r = await upload("video", f);
            if (r) setVideo(r);
          }}
        />
      </Section>

      <Section n={4} title="รูปปก (ถ้ามี)">
        <Muted>รูปแนวนอน 16:9 ที่เห็นแล้วรู้ว่าผลงานคืออะไร · {HANDIN_UPLOADS.cover.labelTh}</Muted>
        {cover && (
          // eslint-disable-next-line @next/next/no-img-element -- a fresh upload or a Backblaze URL, shown as is
          <img src={cover.preview} alt="รูปปก" className="aspect-video w-full rounded-xl object-cover" />
        )}
        <Picker
          kind="cover"
          label={cover ? "เปลี่ยนรูปปก" : "เลือกรูปปก"}
          icon={<ImagePlus className="h-5 w-5" aria-hidden="true" />}
          uploading={uploading}
          disabled={busy}
          onFile={async (f) => {
            const r = await upload("cover", f);
            if (r) setCover(r);
          }}
        />
      </Section>

      <Section n={5} title="ภาพหน้าจอ">
        <Muted>1 ถึง 4 รูป ผลงานตอนใช้งานจริง ไม่มีหน้าคนที่ยังไม่ได้อนุญาต</Muted>
        {shots.length > 0 && (
          <div className="grid grid-cols-2 gap-3">
            {shots.map((s, i) => (
              <div key={s.ref} className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element -- a fresh upload or a Backblaze URL, shown as is */}
                <img src={s.preview} alt={`ภาพหน้าจอ ${i + 1}`} className="aspect-video w-full rounded-xl object-cover" />
                <button
                  type="button"
                  onClick={() => edit(setShots, shots.filter((x) => x.ref !== s.ref))}
                  aria-label={`ลบภาพหน้าจอ ${i + 1}`}
                  className="absolute right-1 top-1 flex h-11 w-11 items-center justify-center rounded-full"
                  style={{ backgroundColor: EL.ink, color: EL.flameWhite }}
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        )}
        {shots.length < 4 && (
          <Picker
            kind="screenshot"
            label={`เพิ่มภาพหน้าจอ (${shots.length}/4)`}
            icon={<ImagePlus className="h-5 w-5" aria-hidden="true" />}
            uploading={uploading}
            disabled={busy}
            onFile={async (f) => {
              const r = await upload("screenshot", f);
              if (r) setShots((prev) => [...prev, r].slice(0, 4));
            }}
          />
        )}
      </Section>

      <Section n={6} title="ลิงก์ให้ลองใช้ (ถ้ามี)">
        <input
          value={prototypeUrl}
          onChange={(e) => edit(setPrototypeUrl, e.target.value)}
          inputMode="url"
          placeholder="https://"
          aria-label="ลิงก์ให้ลองใช้"
          className={fieldClass}
          style={fieldStyle}
        />
        <Muted>เว็บ แอป หรือหน้าที่คนอื่นลองใช้ได้</Muted>
      </Section>

      {/* The submit bar stays on screen, so the button is never hard to find. */}
      <div
        className="fixed inset-x-0 bottom-0 z-20 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3"
        style={{ backgroundColor: `${EL.cream}f2`, boxShadow: `0 -1px 0 ${EL.ink}22` }}
      >
        <div className="mx-auto max-w-xl space-y-2">
          {error && <ErrorText>{error}</ErrorText>}
          {saved && !pending && !error ? (
            <p className="flex items-center justify-center gap-2 text-[15px] font-semibold" role="status">
              <CircleCheck className="h-5 w-5" style={{ color: EL.flame }} aria-hidden="true" />
              ส่งผลงานแล้ว แก้ได้จนถึงเวลาปิดรับ
            </p>
          ) : (
            !error && (
              <p className="text-center text-sm" aria-live="polite">
                ครบ {total - missing.length}/{total}
                {missing.length > 0 && ` · ยังขาด ${missing.join(", ")}`}
              </p>
            )
          )}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={submit}
              disabled={busy}
              aria-busy={pending}
              className="inline-flex min-h-14 min-w-0 flex-1 items-center justify-center gap-2 rounded-full px-4 text-lg font-bold disabled:opacity-50 motion-safe:transition-transform motion-safe:active:scale-[0.98]"
              style={{ ...filled, boxShadow: `0 6px 20px ${EL.flame}66` }}
            >
              {pending ? <Loader2 className="h-5 w-5 motion-safe:animate-spin" aria-hidden="true" /> : <Upload className="h-5 w-5" aria-hidden="true" />}
              {existing || saved ? "บันทึกผลงาน" : "ส่งผลงาน"}
            </button>
            {/* Once the team has handed in: the certificate, beside saving again (Angpao, 2026-12-13). */}
            {saved && !pending && !error && (
              <a
                href={CERTIFICATE_PATH}
                className="inline-flex min-h-14 min-w-0 flex-1 items-center justify-center gap-2 rounded-full px-4 text-lg font-bold motion-safe:transition-transform motion-safe:active:scale-[0.98]"
                style={{ backgroundColor: EL.cream, color: EL.ink, boxShadow: `inset 0 0 0 2px ${EL.ink}` }}
              >
                <Award className="h-5 w-5" aria-hidden="true" />
                รับเกียรติบัตร
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function Section({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="flex items-center gap-3 text-xl font-semibold">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm" style={filled} aria-hidden="true">
          {n}
        </span>
        {title}
      </h2>
      {children}
    </section>
  );
}

function Field({ label, hint, count, children }: { label: string; hint?: string; count?: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-2">
      <span className="flex items-baseline justify-between gap-3">
        <span className="text-[15px] font-semibold">{label}</span>
        {count && <span className="text-xs opacity-60">{count}</span>}
      </span>
      {hint && <Muted>{hint}</Muted>}
      {children}
    </label>
  );
}

function Picker({
  kind,
  label,
  icon,
  uploading,
  disabled,
  onFile,
}: {
  kind: HandInUploadKind;
  label: string;
  icon: React.ReactNode;
  uploading: Uploading;
  disabled: boolean;
  onFile: (f: File) => void;
}) {
  const mine = uploading?.kind === kind;
  return (
    <label
      className={`flex min-h-14 w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed px-4 py-3 text-base font-semibold ${disabled ? "opacity-60" : "cursor-pointer"}`}
      style={{ borderColor: `${EL.ink}44` }}
    >
      {mine ? <Loader2 className="h-5 w-5 motion-safe:animate-spin" aria-hidden="true" /> : icon}
      {mine ? `กำลังอัปโหลด ${uploading.pct}%` : label}
      <input
        type="file"
        accept={ACCEPT[kind]}
        className="sr-only"
        disabled={disabled}
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) onFile(f);
        }}
      />
    </label>
  );
}
