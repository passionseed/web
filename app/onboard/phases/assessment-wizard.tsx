"use client";

import { useRef, useState, type ComponentType } from "react";
import type { LucideProps } from "lucide-react";
import {
  CheckCircle2,
  CircleDashed,
  Compass,
  FileText,
  GraduationCap,
  HelpCircle,
  Landmark,
  Lightbulb,
  Map,
  Search,
  Target,
  Users,
} from "lucide-react";

import styles from "@/components/site/tool.module.css";
import { BackButton } from "../components/back-button";
import { TcasTargetPicker } from "../components/tcas-target-picker";
import { saveGrade } from "@/app/me/actions";
import { bangkokToday } from "@/lib/content/shift-cohort";
import { GRADE_COPY, GRADE_LABEL } from "@/lib/me/tcas-copy";
import { deriveOutputs, stageFromGrade } from "@/lib/onboarding/derive";
import type { Grade } from "@/lib/tcas/year";
import type {
  CollectedData,
  OnboardingStep,
  TargetClarity,
} from "@/types/onboarding";

interface Props {
  data: CollectedData;
  advance: (step: OnboardingStep, updates: Partial<CollectedData>) => void;
  goBack: () => void | Promise<void>;
}

type WizardStep =
  | "grade"
  | "target_clarity"
  | "tcas_target"
  | "primary_blocker"
  | "confidence"
  | "commitment_signal";

type Icon = ComponentType<LucideProps>;

type Option = {
  value: string;
  en: string;
  th: string;
  hintEn?: string;
  hintTh?: string;
  icon: Icon;
};

const QUESTIONS: Record<
  WizardStep,
  { en: string; th: string; subEn?: string; subTh?: string }
> = {
  grade: {
    en: "What grade are you in?",
    th: GRADE_COPY.question,
    subEn: "So we can tell you how long you have before TCAS.",
    subTh: GRADE_COPY.why,
  },
  target_clarity: {
    en: "How clear is your direction?",
    th: "เป้าหมายของคุณชัดแค่ไหน?",
    subEn: "No wrong answer. This just sets the pace.",
    subTh: "ไม่มีคำตอบผิด แค่ช่วยปรับจังหวะให้เหมาะกับคุณ",
  },
  tcas_target: {
    en: "Choose your target TCAS goal",
    th: "เลือกเป้าหมาย TCAS ในใจ",
    subEn: "If you have a university or program in mind, select them below (or skip for now).",
    subTh: "ถ้าพอรู้แล้วว่าอยากไปที่ไหน เลือกมหาวิทยาลัยหรือสาขาไว้ได้เลย หรือจะข้ามไปก่อนก็ได้",
  },
  primary_blocker: {
    en: "What's the biggest friction right now?",
    th: "ตอนนี้อะไรคืออุปสรรคใหญ่ที่สุด?",
  },
  confidence: {
    en: "How sure do you feel about your path?",
    th: "คุณมั่นใจกับทิศทางแค่ไหน?",
    subEn: "Includes how clear the future feels: one answer covers both.",
    subTh: "รวมถึงว่าภาพอนาคตในใจชัดแค่ไหน ตอบครั้งเดียวพอ",
  },
  commitment_signal: {
    en: "How far have you already acted?",
    th: "คุณเริ่มลงมือไปถึงไหนแล้ว?",
  },
};

const OPTIONS: Record<WizardStep, Option[]> = {
  grade: [
    { value: "m4", en: "M.4 (grade 10)", th: GRADE_LABEL.m4, icon: GraduationCap },
    { value: "m5", en: "M.5 (grade 11)", th: GRADE_LABEL.m5, icon: GraduationCap },
    { value: "m6", en: "M.6 (grade 12)", th: GRADE_LABEL.m6, icon: GraduationCap },
    { value: "other", en: "Something else", th: GRADE_LABEL.other, icon: CircleDashed },
  ],
  target_clarity: [
    {
      value: "none",
      en: "No idea yet",
      th: "ยังไม่รู้เลย",
      hintEn: "Starting from a blank page.",
      hintTh: "เริ่มจากศูนย์เลย",
      icon: HelpCircle,
    },
    {
      value: "field_only",
      en: "I know the field",
      th: "รู้แค่สายงาน",
      hintEn: "Direction yes, school/program not yet.",
      hintTh: "รู้สาย แต่ยังไม่ล็อกคณะ/มหาวิทยาลัย",
      icon: Map,
    },
    {
      value: "specific",
      en: "Specific target",
      th: "มีเป้าหมายชัด",
      hintEn: "School + program in mind.",
      hintTh: "มีมหาวิทยาลัยและหลักสูตรในใจ",
      icon: Target,
    },
  ],
  tcas_target: [],
  primary_blocker: [
    {
      value: "dont_know",
      en: "Don't know what to choose",
      th: "ไม่รู้จะเลือกอะไร",
      icon: HelpCircle,
    },
    {
      value: "low_profile",
      en: "Not confident in my profile",
      th: "ไม่มั่นใจในโปรไฟล์",
      icon: CircleDashed,
    },
    {
      value: "financial",
      en: "Financial concern",
      th: "กังวลเรื่องค่าใช้จ่าย",
      icon: Landmark,
    },
    {
      value: "family_pressure",
      en: "Family pressure",
      th: "แรงกดดันจากครอบครัว",
      icon: Users,
    },
    {
      value: "application_process",
      en: "Confused about applications",
      th: "สับสนเรื่องขั้นตอนสมัคร",
      icon: FileText,
    },
  ],
  confidence: [
    {
      value: "low",
      en: "Still foggy",
      th: "ยังมั่วอยู่",
      hintEn: "Hard to picture what comes next.",
      hintTh: "ยังนึกภาพต่อไปไม่ออก",
      icon: CircleDashed,
    },
    {
      value: "medium",
      en: "Some shape forming",
      th: "เริ่มเห็นเค้าโครง",
      hintEn: "Ideas exist, not locked yet.",
      hintTh: "มีแนวแล้ว แต่ยังไม่ล็อก",
      icon: Lightbulb,
    },
    {
      value: "high",
      en: "Pretty clear",
      th: "ค่อนข้างชัด",
      hintEn: "You can name the direction.",
      hintTh: "พอจะบอกได้ว่าจะไปทางไหน",
      icon: CheckCircle2,
    },
  ],
  commitment_signal: [
    {
      value: "browsing",
      en: "Just browsing",
      th: "แค่เปิดดู",
      icon: Compass,
    },
    {
      value: "researching",
      en: "Actively researching",
      th: "กำลังหาข้อมูล",
      icon: Search,
    },
    {
      value: "preparing",
      en: "Already preparing",
      th: "เตรียมตัวแล้ว",
      icon: CheckCircle2,
    },
  ],
};

type AssessmentFields = Required<
  Pick<
    CollectedData,
    | "stage"
    | "target_clarity"
    | "primary_blocker"
    | "confidence"
    | "commitment_signal"
  >
>;

function careerDirectionFromConfidence(
  confidence: CollectedData["confidence"]
): CollectedData["career_direction"] {
  if (confidence === "high") return "clear_goal";
  if (confidence === "medium") return "some_ideas";
  return "no_idea";
}

export function AssessmentWizardPhase({ data, advance, goBack }: Props) {
  const [stepIndex, setStepIndex] = useState(0);
  const [answers, setAnswers] = useState<Partial<CollectedData>>({});
  const [grade, setGrade] = useState<Grade | null>(null);
  const [gradeSave, setGradeSave] = useState<"idle" | "saving" | "failed">("idle");
  // Taps come faster than renders: the ref stops a second one from saving twice.
  const savingGrade = useRef(false);
  const language = (data.language ?? "th") as "en" | "th";
  const isEnglish = language === "en";
  const wizardSteps = buildWizardSteps(
    answers.target_clarity ?? data.target_clarity
  );

  const currentField = wizardSteps[stepIndex];
  const question = QUESTIONS[currentField];
  const options = OPTIONS[currentField];
  const progress = ((stepIndex + 1) / wizardSteps.length) * 100;

  /** The grade goes to the account (as a TCAS year); only the stage it means stays in the answers. */
  const pickGrade = async (picked: Grade) => {
    if (savingGrade.current) return;
    savingGrade.current = true;
    setGrade(picked);
    setAnswers((current) => ({ ...current, stage: stageFromGrade(picked, bangkokToday()) }));
    setGradeSave("saving");
    const { ok } = await saveGrade(picked).catch(() => ({ ok: false }));
    savingGrade.current = false;
    setGradeSave(ok ? "idle" : "failed");
    if (ok) setStepIndex(1);
  };

  const handleSelect = (value: string) => {
    if (currentField === "grade") {
      void pickGrade(value as Grade);
      return;
    }
    const nextAnswers = { ...answers, [currentField]: value };
    if (currentField === "target_clarity" && value !== "specific") {
      delete nextAnswers.target_university_id;
      delete nextAnswers.target_university_name;
      delete nextAnswers.target_program_id;
      delete nextAnswers.target_program_name;
    }
    setAnswers(nextAnswers);

    const nextSteps = buildWizardSteps(
      nextAnswers.target_clarity ?? data.target_clarity
    );
    if (stepIndex < nextSteps.length - 1) {
      setStepIndex((current) => current + 1);
      return;
    }

    const completeAnswers = nextAnswers as AssessmentFields;
    const career_direction = careerDirectionFromConfidence(
      completeAnswers.confidence
    );
    const derived = deriveOutputs({
      ...completeAnswers,
      career_direction,
    });
    void advance("results", {
      ...completeAnswers,
      career_direction,
      ...derived,
    });
  };

  const handleBack = () => {
    if (stepIndex > 0) {
      setStepIndex((current) => current - 1);
      return;
    }

    void goBack();
  };

  return (
    <div
      className={`mx-auto w-full transition-[max-width] duration-300 ${
        currentField === "tcas_target" ? "max-w-3xl" : "max-w-lg"
      }`}
    >
      <div className="flex items-center justify-between gap-3">
        <BackButton
          label={isEnglish ? "Back" : "ย้อนกลับ"}
          onClick={handleBack}
        />
        <p className={`${styles.quiet} tabular-nums`}>
          {stepIndex + 1}/{wizardSteps.length}
        </p>
      </div>

      <div
        className="mt-2 h-1 overflow-hidden rounded-full bg-white/10"
        role="progressbar"
        aria-valuenow={stepIndex + 1}
        aria-valuemin={1}
        aria-valuemax={wizardSteps.length}
      >
        <div
          className="h-full rounded-full bg-[var(--site-accent)] transition-[width] duration-300 motion-reduce:transition-none"
          style={{ width: `${progress}%` }}
        />
      </div>

      <h1 className={`${styles.title} mt-6`}>
        {isEnglish ? question.en : question.th}
      </h1>
      {question.subEn ? (
        <p className={styles.lead}>
          {isEnglish ? question.subEn : question.subTh}
        </p>
      ) : null}

      <div className="mt-7">
          {currentField === "tcas_target" ? (
            <TcasTargetPicker
              data={{ ...data, ...answers }}
              language={language}
              onChange={(updates) => {
                setAnswers((current) => ({ ...current, ...updates }));
              }}
              onContinue={() => {
                setStepIndex((current) => current + 1);
              }}
              onSkip={() => {
                setAnswers((current) => ({
                  ...current,
                  target_university_id: undefined,
                  target_university_name: undefined,
                  target_program_id: undefined,
                  target_program_name: undefined,
                }));
                setStepIndex((current) => current + 1);
              }}
            />
          ) : (
            <div className="flex flex-col gap-2" aria-busy={gradeSave === "saving"}>
              {options.map((option) => {
                const Icon = option.icon;
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => handleSelect(option.value)}
                    aria-pressed={currentField === "grade" ? option.value === grade : undefined}
                    className={`${styles.choice} !min-h-16 rounded-2xl`}
                  >
                    <Icon aria-hidden="true" />
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold">
                        {isEnglish ? option.en : option.th}
                      </span>
                      {option.hintEn ? (
                        <span className="block text-sm text-[var(--site-secondary)]">
                          {isEnglish ? option.hintEn : option.hintTh}
                        </span>
                      ) : null}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
          {currentField === "grade" && gradeSave === "failed" && grade ? (
            <div className="mt-4" role="alert">
              <p className={styles.error}>{isEnglish ? "We couldn't save your grade." : GRADE_COPY.failed}</p>
              <div className="mt-3 flex flex-wrap gap-3">
                <button type="button" className="site-button" onClick={() => void pickGrade(grade)}>
                  {isEnglish ? "Try again" : GRADE_COPY.retry}
                </button>
                <button
                  type="button"
                  className="min-h-11 px-3 underline underline-offset-4"
                  onClick={() => {
                    setGradeSave("idle");
                    setStepIndex(1);
                  }}
                >
                  {isEnglish ? "Carry on for now" : GRADE_COPY.skip}
                </button>
              </div>
            </div>
          ) : null}
      </div>
    </div>
  );
}

function buildWizardSteps(targetClarity?: TargetClarity): WizardStep[] {
  const steps: WizardStep[] = ["grade", "target_clarity"];

  if (targetClarity === "specific") {
    steps.push("tcas_target");
  }

  steps.push("primary_blocker", "confidence", "commitment_signal");

  return steps;
}
