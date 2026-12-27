"use client";

import { Clapperboard, Download, Loader2, RotateCw, Share2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { EL_GROUND as G } from "@/components/hackathon/poster/elemental/brand";
import { certificateMotionFilename, type CertificateLang } from "@/lib/hackathon/elemental/certificate";

import { canMakeMp4, loadSprite, makeStoryGif, makeStoryMp4 } from "./motion";
import { ghostButton } from "./ui";

type Kind = "mp4" | "gif";

// DRAFT copy
const COPY = {
  make: { mp4: "ทำวิดีโอ IG Story แบบเคลื่อนไหว", gif: "ทำเป็น GIF สำหรับส่งในแชท" },
  making: { mp4: "กำลังทำวิดีโอ", gif: "กำลังทำ GIF" },
  share: { mp4: "แชร์วิดีโอไป IG หรือบันทึกลงรูปภาพ", gif: "แชร์ GIF" },
  save: { mp4: "ดาวน์โหลดวิดีโอ (MP4)", gif: "ดาวน์โหลด GIF" },
  gifHint: "GIF ขยับในแชทอย่าง LINE หรือ Discord แต่ใน IG Story จะขึ้นเป็นรูปนิ่ง ลง IG ใช้วิดีโอ",
  failed: "ทำไม่สำเร็จ ลองอีกครั้ง หรือใช้รูปนิ่งแทนได้",
  shareFailed: "แชร์ไม่สำเร็จ กดดาวน์โหลดแทนได้",
  retry: "ลองอีกครั้ง",
};

type State = { step: "idle" } | { step: "making"; done: number } | { step: "ready"; file: File; url: string } | { step: "failed" };

/**
 * The IG story in motion, made on the phone when asked: an MP4 that plays
 * in Instagram Stories, and a GIF for chats. Ready, it opens the share sheet
 * (iOS saves a video to Photos from there; a download lands in Files) with a
 * plain download beside it.
 */
export function MotionDownloads({ spriteUrl, lang }: { spriteUrl: string; lang: CertificateLang }) {
  const [mp4, setMp4] = useState(false);
  useEffect(() => {
    let live = true;
    canMakeMp4().then((ok) => live && setMp4(ok));
    return () => {
      live = false;
    };
  }, []);
  return (
    <div className="grid gap-3">
      {mp4 && <Maker kind="mp4" spriteUrl={spriteUrl} lang={lang} />}
      <Maker kind="gif" spriteUrl={spriteUrl} lang={lang} quiet />
    </div>
  );
}

function Maker({ kind, spriteUrl, lang, quiet }: { kind: Kind; spriteUrl: string; lang: CertificateLang; quiet?: boolean }) {
  const [state, setState] = useState<State>({ step: "idle" });
  const [shareFailed, setShareFailed] = useState(false);
  const ghost = ghostButton();
  const run = useRef(0);

  // A new name or language is a new certificate: drop what was made for the old one.
  useEffect(() => {
    run.current++;
    setState({ step: "idle" });
  }, [spriteUrl]);
  useEffect(() => () => void (state.step === "ready" && URL.revokeObjectURL(state.url)), [state]);

  const make = async () => {
    const id = ++run.current;
    setState({ step: "making", done: 0 });
    try {
      const sprite = await loadSprite(spriteUrl);
      const progress = (done: number) => id === run.current && setState({ step: "making", done });
      const blob = kind === "mp4" ? await makeStoryMp4(sprite, progress) : await makeStoryGif(sprite, progress);
      sprite.close();
      if (id !== run.current) return;
      const file = new File([blob], certificateMotionFilename(kind, lang), { type: blob.type });
      setState({ step: "ready", file, url: URL.createObjectURL(blob) });
    } catch {
      if (id === run.current) setState({ step: "failed" });
    }
  };

  if (state.step === "ready") {
    const canShare = typeof navigator !== "undefined" && typeof navigator.canShare === "function" && navigator.canShare({ files: [state.file] });
    return (
      <div className="grid gap-2">
        {canShare && (
          <button
            type="button"
            className={quiet ? link : ghost.className}
            style={quiet ? { color: G.secondary } : ghost.style}
            onClick={async () => {
              setShareFailed(false);
              try {
                await navigator.share({ files: [state.file], title: "เกียรติบัตร Elemental" });
              } catch (error) {
                if (!(error instanceof DOMException && error.name === "AbortError")) setShareFailed(true);
              }
            }}
          >
            <Share2 className="h-5 w-5" aria-hidden="true" />
            {COPY.share[kind]}
          </button>
        )}
        <a href={state.url} download={state.file.name} className={canShare || quiet ? link : ghost.className} style={canShare || quiet ? { color: G.secondary } : ghost.style}>
          <Download className="h-5 w-5" aria-hidden="true" />
          {COPY.save[kind]}
        </a>
        {shareFailed && (
          <p className="text-[14px]" style={{ color: G.error }} role="alert">
            {COPY.shareFailed}
          </p>
        )}
      </div>
    );
  }

  if (state.step === "making") {
    const pct = Math.round(state.done * 100);
    return (
      <div role="status" aria-live="polite" className={quiet ? link : ghost.className} style={quiet ? { color: G.secondary } : { ...ghost.style, opacity: 0.85 }}>
        <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
        {COPY.making[kind]} {pct}%
      </div>
    );
  }

  return (
    <div className="grid gap-1">
      <button type="button" onClick={make} className={quiet ? link : ghost.className} style={quiet ? { color: G.secondary } : ghost.style}>
        {state.step === "failed" ? <RotateCw className="h-5 w-5" aria-hidden="true" /> : <Clapperboard className="h-5 w-5" aria-hidden="true" />}
        {state.step === "failed" ? `${COPY.retry}: ${COPY.make[kind]}` : COPY.make[kind]}
      </button>
      {state.step === "failed" && (
        <p className="text-[14px]" style={{ color: G.error }} role="alert">
          {COPY.failed}
        </p>
      )}
      {kind === "gif" && state.step === "idle" && (
        <p className="text-center text-[13px] leading-relaxed" style={{ color: G.fine }}>
          {COPY.gifHint}
        </p>
      )}
    </div>
  );
}

const link = "mx-auto inline-flex min-h-[44px] items-center gap-2 text-[14px] underline underline-offset-4";
