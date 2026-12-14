"use client";

import { Download, FileText, Loader2, Lock, Pencil, RotateCw, Share2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { useReducedMotionSafe } from "@/components/hackathon/elemental/use-reduced-motion";
import { EL, EL_GROUND as G } from "@/components/hackathon/poster/elemental/brand";
import { SHIFT_PAYMENT } from "@/lib/content/shift-cohort";
import { certificateFilename, type CertificateFormat, type CertificateLang } from "@/lib/hackathon/elemental/certificate";
import { CERTIFICATE_NAME_MAX, certificateNameEnSchema, certificateNameSchema, type CertificateFacts, type CertificateGate, type FeedbackRecord } from "@/lib/hackathon/elemental/feedback";

import { errorText, type FeedbackApi } from "./api";
import { MotionDownloads } from "./MotionDownloads";
import { TiltCertificate } from "./TiltCertificate";
import { Tag, accent, display, ghostButton, primaryButton } from "./ui";

/** `layers`: the A4 as the tilt's layer sprite rather than one flat image. */
export type ImageUrl = (format: CertificateFormat, opts?: { download?: boolean; name?: string; layers?: boolean; lang?: CertificateLang }) => string;

/** Each element's loud pixels, for the reveal (the same families the certificate draws). */
// DRAFT copy
const COPY = {
  unlockedTag: "[ UNLOCKED ] // ELEMENTAL 2026",
  title: "เกียรติบัตรของเรา",
  landscape: "แนวนอน สำหรับพิมพ์",
  story: "IG Story",
  saveStory: "ดาวน์โหลดรูปสำหรับ IG Story",
  savePdf: "ดาวน์โหลด PDF สำหรับพิมพ์",
  savePng: "ดาวน์โหลดรูปแนวนอน",
  share: "แชร์",
  shareFailed: "แชร์ไม่สำเร็จ ดาวน์โหลดรูปแล้วแชร์เองได้",
  rename: "ชื่อผิด? แก้ชื่อ",
  langThai: "ภาษาไทย",
  langEnglish: "English",
  enTitle: "ชื่อภาษาอังกฤษของเรา",
  enHint: "พิมพ์ชื่อและนามสกุลเป็นตัวอักษรภาษาอังกฤษ ชื่อนี้จะอยู่บนเกียรติบัตรฉบับภาษาอังกฤษ แก้ทีหลังได้",
  enPlaceholder: "Firstname Lastname",
  enSave: "บันทึก แล้วดูเกียรติบัตรภาษาอังกฤษ",
  renameEn: "ชื่อภาษาอังกฤษผิด? แก้ชื่อ",
  renameEnLabel: "ชื่อภาษาอังกฤษบนเกียรติบัตร",
  renameSave: "บันทึกชื่อ",
  renameCancel: "ยกเลิก",
  loadFailed: "โหลดเกียรติบัตรไม่สำเร็จ",
  retry: "ลองอีกครั้ง",
  thanks: "ขอบคุณที่ตอบแบบสอบถาม คำตอบไม่มีผลกับการตัดสิน ทีมงานดูเป็นภาพรวมเพื่อทำงานครั้งหน้าให้ดีขึ้น",
  qrLater: "QR ไปหน้าผลงานของทีมในแกลเลอรีจะขึ้นบนเกียรติบัตรแนวนอน เมื่อทีมงานอนุมัติผลงานแล้ว กลับมาดาวน์โหลดใหม่ได้ที่หน้านี้",
  help: `ติดปัญหา ทักไลน์ ${SHIFT_PAYMENT.lineId}`,
};

/** The certificate, its downloads, the share sheet and a change of name. */
export function CertificateView({
  facts,
  record,
  imageUrl,
  api,
  onRenamed,
  galleryQr,
}: {
  /** False: the team's hand-in isn't approved for the gallery yet, so the A4 has no QR. */
  galleryQr?: boolean;
  facts: CertificateFacts;
  record: FeedbackRecord;
  imageUrl: ImageUrl;
  api: FeedbackApi;
  /** Just submitted. The certificate shows at once either way (Angpao, 2026-12-13). */
  reveal?: boolean;
  onRenamed: (record: FeedbackRecord) => void;
}) {
  const reduced = useReducedMotionSafe();
  const [format, setFormat] = useState<"print" | "story">("print");
  // The certificate and its downloads show at once (Angpao, 2026-12-13): no pixel reveal to sit through first.
  const revealed = true;
  // Thai first; English needs the name in Latin letters before it can be drawn (Angpao, 2026-12-14).
  const [lang, setLang] = useState<CertificateLang>("th");
  const nameEn = record.certificateNameEn ?? "";
  const name = lang === "en" ? nameEn : (record.certificateName ?? "");
  const needsEnglishName = lang === "en" && !nameEn;
  const color = accent(facts.element);
  const primary = primaryButton();
  const ghost = ghostButton();

  return (
    <section aria-labelledby="certificate-title" className="space-y-6">
      <div>
        <Tag color={color}>{COPY.unlockedTag}</Tag>
        <h1 id="certificate-title" className="mt-2 text-[44px] leading-[1.1] sm:text-[56px]" style={display}>
          {COPY.title}
        </h1>
      </div>

      <LangSwitch value={lang} onChange={setLang} />

      {needsEnglishName && <EnglishName api={api} onSaved={onRenamed} />}

      {!needsEnglishName && <FormatSwitch
        value={format}
        onChange={setFormat}
      />}

      {!needsEnglishName && <Preview
        key={`${lang}:${format}:${name}`}
        format={format}
        src={imageUrl(format, { name, lang })}
        layersSrc={reduced ? null : imageUrl(format, { name, layers: true, lang })}
        alt={`เกียรติบัตร Elemental ของ ${name}`}
        veil={null}
      />}

      {!needsEnglishName && <div className={`grid gap-3 transition-opacity duration-500 ${revealed ? "opacity-100" : "pointer-events-none opacity-0"}`} aria-hidden={!revealed}>
        <a href={imageUrl("story", { download: true, name, lang })} download={certificateFilename("story", lang)} className={primary.className} style={primary.style}>
          <Download className="h-5 w-5" aria-hidden="true" />
          {COPY.saveStory}
        </a>
        <MotionDownloads spriteUrl={imageUrl("story", { name, layers: true, lang })} lang={lang} />
        <a href={imageUrl("pdf", { download: true, name, lang })} download={certificateFilename("pdf", lang)} className={ghost.className} style={ghost.style}>
          <FileText className="h-5 w-5" aria-hidden="true" />
          {COPY.savePdf}
        </a>
        <ShareButton url={imageUrl("story", { name, lang })} enabled={revealed} />
        <a href={imageUrl("print", { download: true, name, lang })} download={certificateFilename("print", lang)} className="mx-auto inline-flex min-h-[44px] items-center gap-2 text-[14px] underline underline-offset-4" style={{ color: G.secondary }}>
          {COPY.savePng}
        </a>
      </div>}

      {!needsEnglishName && revealed && galleryQr === false && (
        <p className="text-[14px] leading-relaxed" style={{ color: G.secondary }}>
          {COPY.qrLater}
        </p>
      )}

      {!needsEnglishName && revealed && <Rename key={lang} lang={lang} name={name} api={api} onRenamed={onRenamed} />}

      <p className="text-[14px] leading-relaxed" style={{ color: G.fine }}>
        {COPY.thanks}
      </p>
    </section>
  );
}

/** Thai or English certificate. English asks for the name in Latin letters first. */
function LangSwitch({
  value,
  onChange,
}: {
  value: CertificateLang;
  onChange: (v: CertificateLang) => void;
}) {
  const options = [
    { value: "th" as const, label: COPY.langThai },
    { value: "en" as const, label: COPY.langEnglish },
  ];
  return (
    <div
      role="tablist"
      aria-label="ภาษาของเกียรติบัตร"
      className="grid grid-cols-2 rounded-full p-1"
      style={{
        backgroundColor: "rgba(243,239,230,0.06)",
        boxShadow: `inset 0 0 0 1px ${G.ruleSoft}`,
      }}
    >
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="tab"
            aria-selected={on}
            onClick={() => onChange(o.value)}
            className="min-h-[44px] rounded-full px-3 text-[15px] transition-colors duration-150 focus-visible:outline focus-visible:outline-2"
            style={{
              backgroundColor: on ? G.text : "transparent",
              color: on ? G.bg : G.secondary,
              fontWeight: on ? 600 : 400,
              outlineColor: G.focus,
            }}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/** The step before the English certificate: the student's name in Latin letters. */
function EnglishName({
  api,
  onSaved,
}: {
  api: FeedbackApi;
  onSaved: (r: FeedbackRecord) => void;
}) {
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const primary = primaryButton();
  return (
    <form
      className="space-y-4 rounded-2xl p-5"
      style={{
        backgroundColor: "rgba(243,239,230,0.04)",
        boxShadow: `inset 0 0 0 1px ${G.ruleSoft}`,
      }}
      onSubmit={async (e) => {
        e.preventDefault();
        const parsed = certificateNameEnSchema.safeParse(value);
        if (!parsed.success)
          return setError(parsed.error.issues[0]?.message ?? "");
        setSaving(true);
        const res = await api.save({
          action: "rename_en",
          certificateNameEn: parsed.data,
        });
        setSaving(false);
        if (!res.ok || !res.feedback)
          return setError(errorText(res.ok ? "network" : res.error));
        setError(null);
        onSaved(res.feedback);
      }}
    >
      <div>
        <label htmlFor="name-en" className="block text-[20px]" style={display}>
          {COPY.enTitle}
        </label>
        <p
          className="mt-1 text-[14px] leading-relaxed"
          style={{ color: G.secondary }}
        >
          {COPY.enHint}
        </p>
      </div>
      <input
        id="name-en"
        value={value}
        maxLength={CERTIFICATE_NAME_MAX}
        placeholder={COPY.enPlaceholder}
        autoComplete="off"
        autoCapitalize="words"
        spellCheck={false}
        lang="en"
        onChange={(e) => setValue(e.target.value)}
        aria-invalid={Boolean(error)}
        className="block min-h-[52px] w-full rounded-xl px-4 text-[18px] outline-none focus-visible:ring-2"
        style={{
          backgroundColor: G.inputFill,
          color: G.text,
          boxShadow: `inset 0 0 0 1px ${error ? G.error : G.inputBorder}`,
          ["--tw-ring-color" as string]: G.focus,
        }}
      />
      {error && (
        <p className="text-[14px]" style={{ color: G.error }} role="alert">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={saving}
        className={primary.className}
        style={primary.style}
      >
        {saving && (
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        )}
        {COPY.enSave}
      </button>
    </form>
  );
}

function FormatSwitch({ value, onChange }: { value: "print" | "story"; onChange: (v: "print" | "story") => void }) {
  const options = [
    { value: "print" as const, label: COPY.landscape },
    { value: "story" as const, label: COPY.story },
  ];
  return (
    <div role="tablist" aria-label="รูปแบบเกียรติบัตร" className="grid grid-cols-2 rounded-full p-1" style={{ backgroundColor: "rgba(243,239,230,0.06)", boxShadow: `inset 0 0 0 1px ${G.ruleSoft}` }}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="tab"
            aria-selected={on}
            onClick={() => onChange(o.value)}
            className="min-h-[44px] rounded-full px-3 text-[15px] transition-colors duration-150 focus-visible:outline focus-visible:outline-2"
            style={{ backgroundColor: on ? G.text : "transparent", color: on ? G.bg : G.secondary, fontWeight: on ? 600 : 400, outlineColor: G.focus }}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/**
 * The image with its own loading and error states; the reveal veil sits on
 * top. With `layersSrc` (motion allowed) it is the tilting card.
 */
function Preview({
  format,
  src,
  layersSrc,
  alt,
  veil,
}: {
  format: "print" | "story";
  src: string;
  layersSrc: string | null;
  alt: string;
  veil: ((ready: boolean) => React.ReactNode) | null;
}) {
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  const [attempt, setAttempt] = useState(0);
  const story = format === "story";
  const retry = (u: string) => (attempt ? `${u}${u.includes("?") ? "&" : "?"}r=${attempt}` : u);
  const overlays = (
    <>
      {state === "loading" && !veil && (
        <div className="absolute inset-0 flex items-center justify-center" role="status">
          <Loader2 className="h-6 w-6 animate-spin" style={{ color: story ? G.fine : EL.inkSoft }} aria-hidden="true" />
          <span className="sr-only">กำลังทำเกียรติบัตร</span>
        </div>
      )}
      {state === "failed" && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-4 text-center" role="alert" style={{ color: story ? G.text : EL.ink }}>
          <p className="text-[15px]">{COPY.loadFailed}</p>
          <button
            type="button"
            onClick={() => {
              setState("loading");
              setAttempt((a) => a + 1);
            }}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full px-4 text-[14px] font-semibold"
            style={{ boxShadow: `inset 0 0 0 1px currentColor` }}
          >
            <RotateCw className="h-4 w-4" aria-hidden="true" />
            {COPY.retry}
          </button>
        </div>
      )}
      {/* During the reveal the certificate waits under its pixels while it is drawn, then they clear. */}
      {veil && state !== "failed" && veil(state === "ready")}
    </>
  );

  if (layersSrc) {
    return (
      <div className={story ? "mx-auto w-full max-w-[300px]" : "w-full"}>
        <TiltCertificate key={attempt} src={retry(layersSrc)} aspect={story ? "1080 / 1920" : "1754 / 1240"} alt={alt} onLoad={() => setState("ready")} onError={() => setState("failed")}>
          {overlays}
        </TiltCertificate>
      </div>
    );
  }
  return (
    <div className={story ? "mx-auto w-full max-w-[300px]" : "w-full"}>
      <div
        className="relative overflow-hidden rounded-lg shadow-[0_30px_80px_-30px_rgba(0,0,0,0.9)]"
        style={{ aspectRatio: story ? "1080 / 1920" : "1754 / 1240", backgroundColor: story ? EL.char : EL.cream }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- drawn per student on the server */}
        <img
          src={retry(src)}
          alt={alt}
          onLoad={() => setState("ready")}
          onError={() => setState("failed")}
          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-300 ${state === "ready" ? "opacity-100" : "opacity-0"}`}
        />
        {overlays}
      </div>
    </div>
  );
}

/**
 * The phone's share sheet with the Story image itself, so it can go straight
 * to Instagram or Photos. No public link exists to share: the certificate
 * stays the student's own. Shown only where the browser can share files.
 */
function ShareButton({ url, enabled }: { url: string; enabled: boolean }) {
  const [file, setFile] = useState<File | null>(null);
  const [failed, setFailed] = useState(false);
  const [supported, setSupported] = useState(false);
  const ghost = useMemo(() => ghostButton(), []);

  useEffect(() => {
    if (!enabled || typeof navigator === "undefined" || typeof navigator.canShare !== "function") return;
    let cancelled = false;
    // Fetched ahead, so the tap opens the share sheet at once (iOS needs the tap and the share together).
    fetch(url)
      .then((r) => (r.ok ? r.blob() : Promise.reject(new Error("fetch"))))
      .then((blob) => {
        if (cancelled) return;
        const f = new File([blob], certificateFilename("story"), { type: "image/png" });
        if (navigator.canShare({ files: [f] })) {
          setFile(f);
          setSupported(true);
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [url, enabled]);

  if (!supported || !file) return null;
  return (
    <div>
      <button
        type="button"
        onClick={async () => {
          setFailed(false);
          try {
            await navigator.share({ files: [file], title: "เกียรติบัตร Elemental" });
          } catch (error) {
            if (!(error instanceof DOMException && error.name === "AbortError")) setFailed(true);
          }
        }}
        className={ghost.className}
        style={ghost.style}
      >
        <Share2 className="h-5 w-5" aria-hidden="true" />
        {COPY.share}
      </button>
      {failed && (
        <p className="mt-2 text-[14px]" style={{ color: G.error }} role="alert">
          {COPY.shareFailed}
        </p>
      )}
    </div>
  );
}

function Rename({ name, lang, api, onRenamed }: { name: string; lang: CertificateLang; api: FeedbackApi; onRenamed: (r: FeedbackRecord) => void }) {
  const en = lang === "en";
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState(name);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const primary = primaryButton(false);

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="inline-flex min-h-[44px] items-center gap-2 text-[15px] underline underline-offset-4" style={{ color: G.secondary }}>
        <Pencil className="h-4 w-4" aria-hidden="true" />
        {en ? COPY.renameEn : COPY.rename}
      </button>
    );
  }
  return (
    <form
      className="space-y-3 rounded-2xl p-4"
      style={{ backgroundColor: "rgba(243,239,230,0.04)", boxShadow: `inset 0 0 0 1px ${G.ruleSoft}` }}
      onSubmit={async (e) => {
        e.preventDefault();
        const parsed = (en ? certificateNameEnSchema : certificateNameSchema).safeParse(value);
        if (!parsed.success) return setError(parsed.error.issues[0]?.message ?? "");
        setSaving(true);
        const res = await api.save(en ? { action: "rename_en", certificateNameEn: parsed.data } : { action: "rename", certificateName: parsed.data });
        setSaving(false);
        if (!res.ok || !res.feedback) return setError(errorText(res.ok ? "network" : res.error));
        setOpen(false);
        setError(null);
        onRenamed(res.feedback);
      }}
    >
      <label htmlFor="rename" className="block text-[15px]">
        {en ? COPY.renameEnLabel : "ชื่อบนเกียรติบัตร"}
      </label>
      <input
        id="rename"
        value={value}
        maxLength={CERTIFICATE_NAME_MAX}
        onChange={(e) => setValue(e.target.value)}
        aria-invalid={Boolean(error)}
        className="block min-h-[52px] w-full rounded-xl px-4 text-[18px] outline-none focus-visible:ring-2"
        style={{ backgroundColor: G.inputFill, color: G.text, boxShadow: `inset 0 0 0 1px ${error ? G.error : G.inputBorder}`, ["--tw-ring-color" as string]: G.focus }}
      />
      {error && (
        <p className="text-[14px]" style={{ color: G.error }} role="alert">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" disabled={saving} className={primary.className} style={primary.style}>
          {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          {COPY.renameSave}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="min-h-[44px] text-[15px] underline underline-offset-4" style={{ color: G.secondary }}>
          {COPY.renameCancel}
        </button>
      </div>
    </form>
  );
}

/** Submitted, but the certificate can't be given yet: why, and what to do. */
export function LockedCertificate({ gate, handInHref }: { gate: Exclude<CertificateGate, "open">; handInHref?: string | null }) {
  // DRAFT copy
  const body =
    gate === "no_handin"
      ? "เกียรติบัตรมอบให้ทีมที่ส่งผลงานเข้าแกลเลอรี ระบบยังไม่พบผลงานของทีมเรา ส่งผลงานได้เลยตอนนี้ ใครในทีมส่งก็ได้ แล้วกลับมาที่หน้านี้เพื่อดาวน์โหลด"
      : "นักเรียนอายุต่ำกว่า 20 ปีต้องมีผู้ปกครองยืนยันก่อน จึงจะได้เกียรติบัตร เปิดหน้าหลักเพื่อส่งลิงก์ให้ผู้ปกครอง พอผู้ปกครองยืนยันแล้ว กลับมาหน้านี้ได้เลย";
  return (
    <div className="space-y-4 rounded-2xl p-5" style={{ backgroundColor: "rgba(243,239,230,0.04)", boxShadow: `inset 0 0 0 1px ${G.rule}` }}>
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-full" style={{ backgroundColor: "rgba(243,239,230,0.08)" }}>
          <Lock className="h-5 w-5" style={{ color: G.action }} aria-hidden="true" />
        </span>
        <p className="text-[18px] font-semibold">{gate === "no_handin" ? "ยังไม่พบผลงานในแกลเลอรี" : "รอผู้ปกครองยืนยัน"}</p>
      </div>
      <p className="text-[15px] leading-relaxed" style={{ color: G.secondary }}>
        {body}
      </p>
      <div className="flex flex-wrap gap-x-5 gap-y-1 text-[15px]">
        {gate === "no_handin" && handInHref && (
          <a href={handInHref} className="inline-flex min-h-[44px] items-center font-semibold underline underline-offset-4" style={{ color: G.text }}>
            ส่งผลงานตอนนี้
          </a>
        )}
        {gate === "parent" && (
          <a href="/hackathon/elemental/home" className="inline-flex min-h-[44px] items-center underline underline-offset-4" style={{ color: G.text }}>
            ไปหน้าหลัก
          </a>
        )}
        <a href={SHIFT_PAYMENT.lineUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[44px] items-center underline underline-offset-4" style={{ color: G.text }}>
          {COPY.help}
        </a>
      </div>
    </div>
  );
}

