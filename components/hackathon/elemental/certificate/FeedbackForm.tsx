"use client";

import { ArrowLeft, ArrowRight, Loader2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

import { EL_GROUND as G } from "@/components/hackathon/poster/elemental/brand";
import {
  CERTIFICATE_NAME_MAX,
  FEEDBACK_STEPS,
  NAME_STEP,
  STEP_COUNT,
  certificateNameSchema,
  firstMissing,
  type Answers,
  type Question,
  type CertificateFacts,
  type CertificateGate,
  type FeedbackRecord,
} from "@/lib/hackathon/elemental/feedback";

import { errorText, readLocalDraft, writeLocalDraft, type FeedbackApi } from "./api";
import { ElementProgress } from "./ElementProgress";
import { NamePreview } from "./NamePreview";
import { QuestionField } from "./QuestionField";
import { Tag, accent, display, ghostButton, mono, primaryButton } from "./ui";

type SaveState = "idle" | "saving" | "saved" | "failed";

// DRAFT copy
const COPY = {
  required: "ตอบข้อนี้ก่อนนะ",
  next: "ถัดไป",
  back: "ย้อนกลับ",
  saving: "กำลังบันทึก",
  saved: "บันทึกแล้ว",
  savedLocal: "บันทึกไว้ในเครื่องนี้",
  nameTitle: "ชื่อบนเกียรติบัตร",
  nameHint: "ชื่อจริง ภาษาไทยหรืออังกฤษก็ได้ ตรวจตัวสะกดก่อนส่ง แก้ทีหลังได้",
  namePrivacy: "เกียรติบัตรแสดงแค่ชื่อนี้ ชื่อทีม และธาตุ ไม่มีโรงเรียนหรือข้อมูลติดต่อ",
  submitOpen: "ส่งคำตอบ แล้วรับเกียรติบัตร",
  submitLocked: "ส่งคำตอบ",
};

/**
 * The five-step form. Every change is kept in this browser at once, and the
 * answers go to the server on each step, so a student who leaves comes back
 * to the same step. The last step is the certificate's name.
 */
export function FeedbackForm({
  facts,
  gate,
  initial,
  draftKey,
  api,
  onSubmitted,
}: {
  facts: CertificateFacts;
  gate: CertificateGate;
  initial: FeedbackRecord | null;
  draftKey: string;
  api: FeedbackApi;
  onSubmitted: (record: FeedbackRecord) => void;
}) {
  const [answers, setAnswers] = useState<Answers>(initial?.answers ?? {});
  const [step, setStep] = useState(Math.min(initial?.step ?? 0, STEP_COUNT - 1));
  const [name, setName] = useState(initial?.certificateName ?? facts.suggestedName);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [save, setSave] = useState<SaveState>("idle");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const firstRender = useRef(true);

  // The browser's copy wins when it is newer than the server's draft (answered offline, or the save didn't land).
  useEffect(() => {
    const local = readLocalDraft(draftKey);
    if (!local) return;
    const serverAt = initial?.updatedAt ? Date.parse(initial.updatedAt) : 0;
    if (Date.parse(local.savedAt) > serverAt) {
      setAnswers(local.answers);
      setStep(Math.min(Math.max(0, local.step), STEP_COUNT - 1));
      if (local.name) setName(local.name);
    }
  }, [draftKey, initial?.updatedAt]);

  useEffect(() => {
    writeLocalDraft(draftKey, { answers, step, name });
  }, [draftKey, answers, step, name]);

  // A new step: its heading takes focus and the page goes back to the top of the form.
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    headingRef.current?.focus({ preventScroll: true });
    document.getElementById("feedback-top")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [step]);

  const pushDraft = useCallback(
    async (nextStep: number, nextAnswers: Answers) => {
      setSave("saving");
      const res = await api.save({ action: "draft", step: nextStep, answers: nextAnswers });
      setSave(res.ok ? "saved" : "failed");
    },
    [api],
  );

  function setAnswer(id: string, value: Answers[string] | undefined) {
    setAnswers((prev) => {
      const next = { ...prev };
      if (value === undefined || (Array.isArray(value) && value.length === 0) || value === "") delete next[id];
      else next[id] = value;
      return next;
    });
    setErrors((prev) => {
      if (!prev[id]) return prev;
      const { [id]: _drop, ...rest } = prev;
      void _drop;
      return rest;
    });
  }

  function goNext() {
    const missing = firstMissing(step, answers);
    if (missing) {
      setErrors({ [missing.id]: COPY.required });
      document.getElementById(`field-${missing.id}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    const next = step + 1;
    setStep(next);
    void pushDraft(next, answers);
  }

  function goBack() {
    setErrors({});
    setStep((s) => Math.max(0, s - 1));
  }

  async function submit() {
    setSubmitError(null);
    const parsedName = certificateNameSchema.safeParse(name);
    if (!parsedName.success) {
      setErrors({ name: parsedName.error.issues[0]?.message ?? COPY.required });
      return;
    }
    // A step left half-done (an old draft): send the student back to it.
    const gap = FEEDBACK_STEPS.findIndex((_, i) => firstMissing(i, answers));
    if (gap >= 0) {
      setStep(gap);
      const missing = firstMissing(gap, answers);
      if (missing) setErrors({ [missing.id]: COPY.required });
      return;
    }
    setSubmitting(true);
    const res = await api.save({ action: "submit", answers, certificateName: parsedName.data });
    setSubmitting(false);
    if (!res.ok || !res.feedback) {
      setSubmitError(errorText(res.ok ? "network" : res.error));
      return;
    }
    onSubmitted(res.feedback);
  }

  const isName = step === FEEDBACK_STEPS.length;
  const current = isName ? NAME_STEP : FEEDBACK_STEPS[step];
  const color = accent(current.element);
  // Numbers count what the student sees: the reason map's own node is part of the map.
  const shown = (qs: readonly Question[]) => qs.filter((q) => !(q.kind === "text" && q.widget === "mapNode"));
  const firstNumber = FEEDBACK_STEPS.slice(0, step).reduce((n, s) => n + shown(s.questions).length, 1);
  const primary = primaryButton();
  const ghost = ghostButton(false);

  return (
    <section aria-labelledby="feedback-step-title" className="relative">
      <div id="feedback-top" className="sticky top-0 z-20 -mx-4 scroll-mt-0 px-4 pb-4 pt-3 sm:-mx-6 sm:px-6" style={{ backgroundColor: "rgba(12,13,12,0.92)", backdropFilter: "blur(10px)" }}>
        <ElementProgress step={step} />
      </div>

      <div className="mt-6 flex items-end justify-between gap-4">
        <div>
          <Tag color={color}>
            [ {String(step + 1).padStart(2, "0")} / {String(STEP_COUNT).padStart(2, "0")} ] // {current.element ?? "certificate"}
          </Tag>
          <h2 id="feedback-step-title" ref={headingRef} tabIndex={-1} className="mt-1 text-[40px] leading-[1.15] outline-none" style={display}>
            {isName ? COPY.nameTitle : current.title}
          </h2>
        </div>
        <p className="shrink-0 pb-2 text-[12px]" style={{ ...mono, color: save === "failed" ? G.error : G.fine }} aria-live="polite">
          {save === "saving" ? COPY.saving : save === "saved" ? COPY.saved : save === "failed" ? COPY.savedLocal : ""}
        </p>
      </div>

      {!isName ? (
        <div key={step} className="mt-8 grid gap-12 motion-safe:animate-[elFadeUp_360ms_ease-out]">
          {shown(FEEDBACK_STEPS[step].questions).map((q, i) => (
            <QuestionField
              key={q.id}
              q={q}
              n={firstNumber + i}
              answers={answers}
              error={errors[q.id]}
              color={color}
              onChange={(v) => setAnswer(q.id, v)}
              onAnswer={setAnswer}
            />
          ))}
        </div>
      ) : (
        <div key="name" className="mt-5 grid gap-5 motion-safe:animate-[elFadeUp_360ms_ease-out]">
          <div>
            <label htmlFor="certificate-name" className="block text-[18px]" style={{ color: G.text }}>
              ชื่อที่จะขึ้นบนเกียรติบัตร
            </label>
            <p id="certificate-name-hint" className="mt-1 text-[14px] leading-relaxed" style={{ color: G.secondary }}>
              {COPY.nameHint}
            </p>
            <input
              id="certificate-name"
              value={name}
              maxLength={CERTIFICATE_NAME_MAX}
              autoComplete="name"
              aria-invalid={Boolean(errors.name)}
              aria-describedby={`certificate-name-hint${errors.name ? " certificate-name-error" : ""}`}
              onChange={(e) => {
                setName(e.target.value);
                if (errors.name) setErrors({});
              }}
              className="mt-3 block min-h-[56px] w-full rounded-xl px-4 text-[20px] outline-none focus-visible:ring-2"
              style={{ backgroundColor: G.inputFill, color: G.text, boxShadow: `inset 0 0 0 1px ${errors.name ? G.error : G.inputBorder}`, ["--tw-ring-color" as string]: G.focus }}
            />
            {errors.name && (
              <p id="certificate-name-error" className="mt-2 text-[14px]" style={{ color: G.error }} role="alert">
                {errors.name}
              </p>
            )}
          </div>
          <NamePreview name={name.trim()} teamName={facts.teamName} element={facts.element} kind={facts.kind} />
          <p className="text-[14px] leading-relaxed" style={{ color: G.fine }}>
            {COPY.namePrivacy}
          </p>
        </div>
      )}

      {submitError && (
        <p className="mt-5 rounded-xl px-4 py-3 text-[15px]" style={{ color: G.error, boxShadow: `inset 0 0 0 1px ${G.error}` }} role="alert">
          {submitError}
        </p>
      )}

      {/* The actions stay at the foot of the screen on a phone. */}
      <div className="sticky bottom-0 z-20 -mx-4 mt-8 px-4 pb-[max(16px,env(safe-area-inset-bottom))] pt-4 sm:-mx-6 sm:px-6" style={{ background: `linear-gradient(180deg, rgba(12,13,12,0) 0%, ${G.bg} 35%)` }}>
        <div className="flex gap-3">
          {step > 0 && (
            <button type="button" onClick={goBack} className={`${ghost.className.replace("px-6", "")} w-[52px] shrink-0 sm:w-auto sm:px-6`} style={ghost.style} aria-label={COPY.back}>
              <ArrowLeft className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">{COPY.back}</span>
            </button>
          )}
          {isName ? (
            <button type="button" onClick={submit} disabled={submitting} aria-busy={submitting} className={primary.className} style={primary.style}>
              {submitting && <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />}
              {gate === "open" ? COPY.submitOpen : COPY.submitLocked}
            </button>
          ) : (
            <button type="button" onClick={goNext} className={primary.className} style={primary.style}>
              {COPY.next}
              <ArrowRight className="h-5 w-5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
