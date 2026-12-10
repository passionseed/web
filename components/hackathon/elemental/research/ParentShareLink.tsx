"use client";

import { useEffect, useState, useTransition } from "react";
import { Check, Copy, Loader2, MessageCircle, Share2 } from "lucide-react";

import { EL } from "@/components/hackathon/poster/elemental/brand";
import { getParentShareLink } from "@/app/hackathon/join/[token]/research-actions";

import { ParentEmailForm } from "./ParentEmailForm";
import { ErrorText, filled, outline, primaryClass } from "./ui";

/** The step's button; the parent-address reminder email quotes it (parent-address-nudge.ts). */
export const OPEN_PARENT_LINK_TH = "ให้ผู้ปกครองยืนยัน";

export function parentShareMessage(name: string, url: string): string {
  return `ลิงก์ให้ผู้ปกครองยืนยันการเข้าร่วม Elemental Hackathon${name ? ` ของ${name}` : ""} กดเปิดแล้วกดยินยอมได้เลย ${url}`;
}

const inlineTap = "inline-flex min-h-10 items-center gap-1.5 font-semibold underline underline-offset-4";

/**
 * The parent sign-off without an email from us (Big, 2026-12-10): the parent
 * signs on the student's phone, or the student sends the link by LINE, the
 * share sheet or a copy. Email stays as a small fallback. The link comes from
 * the server on the first tap, so opening the home writes nothing.
 */
export function ParentShareLink({
  token,
  memberId,
  name,
  quiet,
  demo,
}: {
  token: string;
  memberId: string;
  /** The member's nickname, for the message to the parent. */
  name: string;
  /** An outline button: the hackathon home keeps one bright button, for the step that's next. */
  quiet?: boolean;
  demo?: boolean;
}) {
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [canShare, setCanShare] = useState(false);
  const [byEmail, setByEmail] = useState(false);
  const [pending, startTransition] = useTransition();

  useEffect(() => setCanShare(typeof navigator.share === "function"), []);

  function open() {
    if (demo) {
      setUrl(`${window.location.origin}/hackathon/elemental/parent/demo`);
      return;
    }
    setError(null);
    startTransition(async () => {
      const result = await getParentShareLink({ token, memberId });
      if (result.ok) setUrl(result.url);
      else setError(result.error);
    });
  }

  const emailFallback = byEmail ? (
    <ParentEmailForm token={token} memberId={memberId} quiet demo={demo} />
  ) : (
    <button type="button" onClick={() => setByEmail(true)} className="min-h-10 text-sm underline underline-offset-4" style={{ color: EL.inkSoft }}>
      หรือส่งลิงก์ไปที่อีเมลผู้ปกครอง
    </button>
  );

  if (!url) {
    return (
      <div className="space-y-2">
        <button type="button" onClick={open} disabled={pending} aria-busy={pending} className={primaryClass} style={quiet ? outline : filled}>
          {pending && <Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-hidden="true" />}
          {OPEN_PARENT_LINK_TH}
        </button>
        {error && <ErrorText>{error}</ErrorText>}
        <div>{emailFallback}</div>
      </div>
    );
  }

  const message = parentShareMessage(name, url);

  async function copy() {
    await navigator.clipboard.writeText(message).catch(() => undefined);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row">
        <a href={url} className={primaryClass} style={quiet ? outline : filled}>
          ผู้ปกครองอยู่ด้วย กดยืนยันในเครื่องนี้
        </a>
        <a
          href={`https://line.me/R/share?text=${encodeURIComponent(message)}`}
          target="_blank"
          rel="noopener noreferrer"
          className={primaryClass}
          style={outline}
        >
          <MessageCircle className="h-5 w-5" aria-hidden="true" /> ส่งลิงก์ทาง LINE
        </a>
      </div>
      <p className="flex flex-wrap items-center gap-x-3 text-sm">
        {canShare && (
          <button type="button" onClick={() => navigator.share({ text: message }).catch(() => undefined)} className={inlineTap}>
            <Share2 className="h-4 w-4" aria-hidden="true" /> แชร์ทางอื่น
          </button>
        )}
        <button type="button" onClick={copy} className={inlineTap}>
          {copied ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
          <span aria-live="polite">{copied ? "คัดลอกแล้ว" : "คัดลอกลิงก์"}</span>
        </button>
      </p>
      <div>{emailFallback}</div>
    </div>
  );
}
