"use client";

import type { OnboardingStep } from "@/types/onboarding";

const STEPS: OnboardingStep[] = [
  "welcome",
  "interest",
  "assessment",
  "results",
  "account",
];

function dotClass(index: number, currentIndex: number): string {
  if (index === currentIndex) return "w-5 bg-[var(--site-accent)]";
  if (index < currentIndex) return "w-2 bg-[var(--site-paper)]";
  return "w-2 bg-white/25";
}

export function ProgressDots({ currentStep }: { currentStep: OnboardingStep }) {
  const currentIndex = STEPS.indexOf(currentStep);

  return (
    <div
      role="img"
      className="flex items-center gap-1.5"
      aria-label={`Onboarding step ${Math.max(currentIndex + 1, 1)} of ${STEPS.length}`}
    >
      {STEPS.map((step, index) => (
        <span
          key={step}
          className={`block h-2 rounded-full transition-[width,background-color] duration-300 motion-reduce:transition-none ${dotClass(index, currentIndex)}`}
        />
      ))}
    </div>
  );
}
