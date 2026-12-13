"use client";

import { ArrowRight, Check, Clock3, Lock } from "lucide-react";
import { useState } from "react";

import { ElementIcon } from "@/components/hackathon/poster/elemental/element-icons";
import { EL_GROUND as G } from "@/components/hackathon/poster/elemental/brand";
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { teamLine } from "@/lib/hackathon/elemental/certificate";
import { STEP_COUNT, type CertificatePageState, type FeedbackRecord } from "@/lib/hackathon/elemental/feedback";

import { clearLocalDraft, type FeedbackApi } from "./api";
import { CertificateView, LockedCertificate, type ImageUrl } from "./CertificateView";
import { FeedbackForm } from "./FeedbackForm";
import { PhotoHead, Tag, TopLink, accent, display, elementWords, primaryButton } from "./ui";

type Phase = "intro" | "form" | "certificate";

/**
 * One link for the whole thing (HAC-128): the intro with what it takes, the
 * five-step form, then the certificate with its reveal. A student who has
 * already answered lands straight on the certificate.
 */

/** The page's motion: steps fading in, and the question games (roads, hops, shakes, lines drawing, sparks). */
const CERTIFICATE_KEYFRAMES = [
  "@keyframes elFadeUp { from { opacity: 0; transform: translateY(12px) } to { opacity: 1; transform: none } }",
  "@keyframes elRoad { to { stroke-dashoffset: -28 } }",
  "@keyframes elHop { 0% { transform: translateY(0) } 40% { transform: translateY(-8px) } 100% { transform: translateY(0) } }",
  "@keyframes elShake { 0%, 100% { transform: translateX(0) } 25% { transform: translateX(-4px) } 75% { transform: translateX(4px) } }",
  "@keyframes elDraw { from { stroke-dashoffset: 1 } to { stroke-dashoffset: 0 } }",
  "@keyframes elPop { 0% { transform: scale(0) rotate(-30deg) } 100% { transform: scale(1) rotate(0) } }",
].join("\n");

export function CertificateFlow({ state, api, imageUrl, draftKey }: { state: CertificatePageState; api: FeedbackApi; imageUrl: ImageUrl; draftKey: string }) {
  const [record, setRecord] = useState<FeedbackRecord | null>(state.feedback);
  const submitted = Boolean(record?.submittedAt);
  const [phase, setPhase] = useState<Phase>(submitted ? "certificate" : "intro");
  const [justSubmitted, setJustSubmitted] = useState(false);
  const { facts, gate } = state;

  return (
    <>
      <style>{CERTIFICATE_KEYFRAMES}</style>
      {phase === "intro" && <Intro state={state} draft={record} onStart={() => {
            setPhase("form");
            window.scrollTo({ top: 0 });
          }} />}
      {phase === "form" && (
        <div className="mx-auto w-full max-w-xl px-4 pb-6 sm:px-6">
          <FeedbackForm
            facts={facts}
            gate={gate}
            initial={record}
            draftKey={draftKey}
            api={api}
            onSubmitted={(r) => {
              clearLocalDraft(draftKey);
              setRecord(r);
              setJustSubmitted(true);
              setPhase("certificate");
              window.scrollTo({ top: 0 });
            }}
          />
        </div>
      )}
      {phase === "certificate" && record && (
        <div className="mx-auto w-full max-w-xl space-y-8 px-4 pb-16 pt-6 sm:px-6">
          <TopLink />
          {gate === "open" ? (
            <CertificateView facts={facts} record={record} imageUrl={imageUrl} api={api} reveal={justSubmitted} onRenamed={setRecord} galleryQr={state.galleryQr} />
          ) : (
            <section className="space-y-6" aria-labelledby="thanks-title">
              <div>
                <Tag color={accent(facts.element)}>[ ส่งแล้ว ] // ELEMENTAL 2026</Tag>
                <h1 id="thanks-title" className="mt-2 text-[44px] leading-[1.1]" style={display}>
                  ขอบคุณที่ตอบ
                </h1>
                <p className="mt-3 text-[16px] leading-relaxed" style={{ color: G.secondary }}>
                  คำตอบบันทึกแล้ว เกียรติบัตรจะเปิดที่หน้านี้ทันทีที่ครบเงื่อนไขข้างล่าง
                </p>
              </div>
              <LockedCertificate gate={gate} handInHref={state.handInHref} />
            </section>
          )}
        </div>
      )}
    </>
  );
}

/** What it takes, as three steps with where the student stands on each. */
function Intro({ state, draft, onStart }: { state: CertificatePageState; draft: FeedbackRecord | null; onStart: () => void }) {
  const { facts, gate } = state;
  const words = elementWords(facts.element);
  const color = accent(facts.element);
  const resuming = Boolean(draft && Object.keys(draft.answers).length > 0);
  const primary = primaryButton();
  // DRAFT copy
  const steps: { done: boolean | "blocked" | "wait"; title: string; body: string; href?: string | null; link?: string }[] = [
    {
      done: gate === "no_handin" ? "blocked" : true,
      title: "ส่งผลงานเข้าแกลเลอรี",
      href: gate === "no_handin" ? state.handInHref : null,
      link: "ส่งผลงานตอนนี้",
      body: gate === "no_handin" ? "ยังไม่พบผลงานของทีมเรา ส่งผลงานได้เลยตอนนี้ แล้วกลับมารับเกียรติบัตร" : "ทีมเราส่งผลงานแล้ว",
    },
    { done: false, title: "ตอบแบบสอบถาม", body: `${STEP_COUNT} ขั้น ประมาณ 4 นาที แตะ ลาก เลือกเป็นส่วนใหญ่ บันทึกให้ทุกขั้น ออกแล้วกลับมาทำต่อได้` },
    {
      done: gate === "parent" ? "wait" : false,
      title: "รับเกียรติบัตร",
      body: gate === "parent" ? "รอผู้ปกครองยืนยันก่อน ถึงจะเปิดได้" : "รูปสำหรับ IG Story และ PDF สำหรับพิมพ์",
    },
  ];
  return (
    <>
      <PhotoHead element={facts.element} tall>
        <TopLink />
        <div className="pt-[18dvh]">
          <div className="flex items-end justify-between gap-4">
            <Tag color={G.secondary}>
              [ CERTIFICATE ]
            </Tag>
            {facts.element && (
              <span className="motion-safe:animate-[elFadeUp_700ms_ease-out]">
                <ElementIcon element={facts.element} size={56} id="intro-icon" />
              </span>
            )}
          </div>
          <h1 className="mt-3 leading-[1.02]" style={display}>
            <span className="block text-[64px] sm:text-[84px]">เกียรติบัตร</span>
            <span className="block text-[44px] italic sm:text-[56px]" style={{ fontWeight: 300 }}>
              Elemental
            </span>
          </h1>
          <p className="mt-4 max-w-md text-[17px] leading-relaxed" style={{ color: G.secondary }}>
            เล่าให้ทีมงานฟังหน่อยว่า {ELEMENTAL.days} วันที่ผ่านมาเป็นยังไง แล้วรับเกียรติบัตรของเราไปโพสต์หรือพิมพ์เก็บไว้
          </p>
          {(facts.teamName || words) && (
            <p className="mt-4 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-[15px] leading-relaxed" style={{ color }}>
              {facts.teamName && <span>{teamLine(facts.teamName)}</span>}
              {facts.teamName && words && <span aria-hidden="true">·</span>}
              {words && (
                <span>
                  {words.th}{" "}
                  <span className="text-[12px] tracking-[0.14em]" style={{ fontFamily: "var(--font-space-mono), monospace" }}>
                    / {words.en}
                  </span>
                </span>
              )}
            </p>
          )}
        </div>
      </PhotoHead>

      <div className="mx-auto w-full max-w-xl space-y-8 px-4 pb-16 sm:px-6">
        <ol className="space-y-0">
          {steps.map((s, i) => (
            <li key={s.title} className="relative flex gap-4 pb-6 last:pb-0">
              {i < steps.length - 1 && <span className="absolute bottom-0 left-[19px] top-11 w-px" style={{ backgroundColor: G.rule }} aria-hidden="true" />}
              <StepMark n={i + 1} state={s.done} color={color} />
              <div className="pt-1.5">
                <p className="text-[17px] font-semibold">{s.title}</p>
                <p className="mt-1 text-[15px] leading-relaxed" style={{ color: G.secondary }}>
                  {s.body}
                </p>
                {s.href && (
                  <a href={s.href} className="mt-1 inline-flex min-h-[44px] items-center gap-2 text-[15px] font-semibold underline underline-offset-4" style={{ color: G.text }}>
                    {s.link}
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </a>
                )}
              </div>
            </li>
          ))}
        </ol>

        <div className="space-y-3">
          <button type="button" onClick={onStart} className={primary.className} style={primary.style}>
            {resuming ? "ทำต่อจากที่ค้างไว้" : "เริ่มตอบ"}
            <ArrowRight className="h-5 w-5" aria-hidden="true" />
          </button>
          <p className="text-center text-[14px] leading-relaxed" style={{ color: G.fine }}>
            คำตอบไม่มีผลกับการตัดสิน ทีมงานดูเป็นภาพรวมเท่านั้น
          </p>
        </div>
      </div>
    </>
  );
}

function StepMark({ n, state, color }: { n: number; state: boolean | "blocked" | "wait"; color: string }) {
  const base = "relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[15px] font-semibold";
  if (state === true)
    return (
      <span className={base} style={{ backgroundColor: color, color: G.bg }} aria-label="เสร็จแล้ว">
        <Check className="h-5 w-5" strokeWidth={3} aria-hidden="true" />
      </span>
    );
  if (state === "blocked")
    return (
      <span className={base} style={{ backgroundColor: G.bg, boxShadow: `inset 0 0 0 1.5px ${G.error}`, color: G.error }} aria-label="ยังไม่ครบ">
        <Lock className="h-4 w-4" aria-hidden="true" />
      </span>
    );
  if (state === "wait")
    return (
      <span className={base} style={{ backgroundColor: G.bg, boxShadow: `inset 0 0 0 1.5px ${G.outline}`, color: G.secondary }} aria-label="รอ">
        <Clock3 className="h-4 w-4" aria-hidden="true" />
      </span>
    );
  return (
    <span className={base} style={{ backgroundColor: G.bg, boxShadow: `inset 0 0 0 1.5px ${G.outline}`, color: G.text, fontFamily: "var(--font-space-mono), monospace" }}>
      {n}
    </span>
  );
}
