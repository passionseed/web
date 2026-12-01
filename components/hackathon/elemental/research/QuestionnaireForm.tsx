"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";

import { EL, EL_FONT } from "@/components/hackathon/poster/elemental/brand";
import { submitQuestionnaire } from "@/app/hackathon/join/[token]/research-actions";
import type { ResearchVoice } from "@/lib/hackathon/elemental/research";
import type { Phase, Section } from "@/lib/hackathon/elemental/research-questionnaire";

import { ResearchVoiceNote } from "./ResearchVoiceNote";
import { ErrorText, Muted, YesNo, fieldClass, fieldStyle, filled, outline, primaryClass } from "./ui";

type Answers = Record<string, string | number>;

/**
 * One member's questionnaire, one phase, on one page. The start phase asks
 * the research question only of the student's own Discord session
 * (research.ts, researchVoice); anyone else answers the rest, and research
 * stays no until the student chooses.
 */
export function QuestionnaireForm({
  token,
  memberId,
  phase,
  sections,
  backHref,
  researchVoice = "student",
  demo,
}: {
  token: string;
  memberId: string;
  phase: Phase;
  sections: readonly Section[];
  backHref: string;
  /** Who is answering: only "student" is asked about research. */
  researchVoice?: ResearchVoice;
  /** Preview only: nothing is saved. */
  demo?: boolean;
}) {
  const router = useRouter();
  const [answers, setAnswers] = useState<Answers>({});
  const [research, setResearch] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const set = (id: string, value: string | number) => setAnswers((a) => ({ ...a, [id]: value }));
  const items = sections.flatMap((s) => s.items);
  const missing = items.filter((i) => {
    const v = answers[i.id];
    if (i.kind === "text") return typeof v !== "string" || v.trim().length < i.min;
    return v === undefined;
  }).length;
  const asksResearch = phase === "start" && researchVoice === "student";
  const needsResearch = asksResearch && research === null;

  function submit() {
    setError(null);
    if (demo) {
      router.push(backHref);
      return;
    }
    startTransition(async () => {
      const result = await submitQuestionnaire({
        token,
        memberId,
        phase,
        answers,
        researchOptIn: asksResearch ? research ?? undefined : undefined,
      });
      if (result.ok) {
        router.push(backHref);
        router.refresh();
      } else setError(result.error);
    });
  }

  return (
    <div className="space-y-10">
      {sections.map((section) => (
        <section key={section.id} className="space-y-5">
          <div className="space-y-1">
            <h2 className="text-2xl" style={{ fontFamily: EL_FONT.display, fontWeight: 300 }}>
              {section.title}
            </h2>
            {section.intro && <Muted>{section.intro}</Muted>}
          </div>
          {section.items.map((item, n) => (
            <fieldset key={item.id} className="space-y-2">
              <legend className="text-[15px] font-semibold leading-relaxed">
                {n + 1}. {item.th}
              </legend>
              {item.kind === "text" && (
                <>
                  {item.hint && <Muted>{item.hint}</Muted>}
                  <textarea
                    value={(answers[item.id] as string) ?? ""}
                    onChange={(e) => set(item.id, e.target.value)}
                    maxLength={item.max}
                    rows={3}
                    className={fieldClass}
                    style={fieldStyle}
                  />
                </>
              )}
              {item.kind === "choice" && (
                <div className="flex flex-wrap gap-2">
                  {item.options.map((o) => (
                    <button
                      key={o.value}
                      type="button"
                      onClick={() => set(item.id, o.value)}
                      aria-pressed={answers[item.id] === o.value}
                      className="min-h-12 rounded-full px-4 text-[15px] font-semibold"
                      style={answers[item.id] === o.value ? { backgroundColor: EL.ink, color: EL.cream } : outline}
                    >
                      {o.th}
                    </button>
                  ))}
                </div>
              )}
              {item.kind === "likert" && (
                <div className="grid grid-cols-5 gap-1" role="radiogroup" aria-label={item.th}>
                  {(section.scale ?? ["1", "2", "3", "4", "5"]).map((label, i) => (
                    <button
                      key={label}
                      type="button"
                      role="radio"
                      aria-checked={answers[item.id] === i + 1}
                      onClick={() => set(item.id, i + 1)}
                      className="min-h-12 rounded-xl px-1 py-2 text-xs font-semibold leading-tight"
                      style={answers[item.id] === i + 1 ? { backgroundColor: EL.ink, color: EL.cream } : outline}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              )}
            </fieldset>
          ))}
        </section>
      ))}

      {phase === "start" && researchVoice !== "student" && (
        <ResearchVoiceNote voice={researchVoice} optIn={false} later demo={demo} />
      )}

      {asksResearch && (
        <section className="space-y-3">
          <h2 className="text-2xl" style={{ fontFamily: EL_FONT.display, fontWeight: 300 }}>
            งานวิจัย
          </h2>
          <p className="text-[15px] leading-relaxed">
            PassionSeed ศึกษาว่าเครื่องมือ AI แบบไหนช่วยให้นักเรียนทำโปรเจกต์ได้ดีขึ้น ขอใช้คำตอบแบบสอบถามและผลงานของเราในงานวิจัยได้ไหม
            ผลที่เผยแพร่ไม่มีชื่อเรา ชื่อโรงเรียน หรือชื่อผลงาน เลือก &ldquo;ไม่ให้ใช้&rdquo; ก็แข่งและส่งผลงานได้ตามปกติ
            ถ้าอายุยังไม่ถึง 20 ปี จะใช้ได้เมื่อผู้ปกครองยินยอมด้วย
          </p>
          <YesNo value={research} onChange={setResearch} yes="ให้ใช้" no="ไม่ให้ใช้" label="ให้ใช้ในงานวิจัยไหม" />
        </section>
      )}

      <div className="space-y-2">
        <button
          type="button"
          onClick={submit}
          disabled={pending || missing > 0 || needsResearch}
          aria-busy={pending}
          className={`${primaryClass} w-full`}
          style={filled}
        >
          {pending && <Loader2 className="h-5 w-5 motion-safe:animate-spin" aria-hidden="true" />}
          ส่งคำตอบ
        </button>
        {(missing > 0 || needsResearch) && <Muted>เหลืออีก {missing + (needsResearch ? 1 : 0)} ข้อ</Muted>}
        {error && <ErrorText>{error}</ErrorText>}
      </div>
    </div>
  );
}
