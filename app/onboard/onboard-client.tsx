"use client";

import { useCallback, useState } from "react";
import type { User as SupabaseUser } from "@supabase/supabase-js";
import type {
  CollectedData,
  OnboardingState,
  OnboardingStep,
} from "@/types/onboarding";
import bar from "@/components/app-header.module.css";
import { Lockup } from "@/components/brand/Lockup";
import { ToolPage } from "@/components/site/ToolPage";
import { ProgressDots } from "./components/progress-dots";
import { WelcomePhase } from "./phases/welcome";
import { InterestPhase } from "./phases/interest";
import { AssessmentWizardPhase } from "./phases/assessment-wizard";
import { ResultsPhase } from "./phases/results";
import { AccountPhase, type AccountPrefill } from "./phases/account";
import { UserNav } from "@/components/user-nav";

interface OnboardClientProps {
  user: SupabaseUser;
  userId: string;
  isAnonymous: boolean;
  oauthName: string | null;
  initialState: OnboardingState | null;
  /** Overrides the saved step, e.g. to reopen the account form. */
  initialStep?: OnboardingStep;
  accountPrefill?: AccountPrefill | null;
  /** Same-origin path to land on after onboarding, e.g. a lobby join link. */
  nextAfterOnboarding?: string | null;
}

const IS_DEV = process.env.NODE_ENV !== "production";

const PREVIOUS_STEP: Partial<Record<OnboardingStep, OnboardingStep>> = {
  interest: "welcome",
  assessment: "interest",
  results: "assessment",
  account: "results",
};

export function OnboardClient({
  user,
  userId,
  isAnonymous,
  oauthName,
  initialState,
  initialStep,
  accountPrefill,
  nextAfterOnboarding,
}: OnboardClientProps) {
  const [step, setStep] = useState<OnboardingStep>(() => {
    const initial = initialStep ?? initialState?.current_step ?? "welcome";
    // Influence step removed — send leftover sessions forward.
    return initial === "influence" ? "results" : initial;
  });
  const [data, setData] = useState<CollectedData>(
    initialState?.collected_data ?? { language: "th" }
  );

  const saveState = useCallback(
    async (nextStep: OnboardingStep, nextData: CollectedData) => {
      await fetch("/api/onboarding/state", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId,
          step: nextStep,
          collected_data: nextData,
        }),
      });
    },
    [userId]
  );

  const advance = useCallback(
    async (nextStep: OnboardingStep, updates: Partial<CollectedData>) => {
      const nextData = { ...data, ...updates };
      setData(nextData);
      setStep(nextStep);
      if (typeof window !== "undefined") {
        window.scrollTo({ top: 0, behavior: "auto" });
      }
      await saveState(nextStep, nextData);
    },
    [data, saveState]
  );

  const updateLanguage = useCallback(
    async (language: "en" | "th") => {
      const nextData = { ...data, language };
      setData(nextData);
      await saveState(step, nextData);
    },
    [data, saveState, step]
  );

  const goBack = useCallback(async () => {
    const previousStep = PREVIOUS_STEP[step];
    if (!previousStep) {
      return;
    }

    setStep(previousStep);
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "auto" });
    }
    await saveState(previousStep, data);
  }, [data, saveState, step]);

  const language = (data.language ?? "th") as "en" | "th";

  const resetOnboarding = useCallback(async () => {
    if (!IS_DEV) {
      return;
    }

    const response = await fetch("/api/onboarding/reset", {
      method: "POST",
    });

    if (!response.ok) {
      return;
    }

    setStep("welcome");
    setData({ language });
  }, [language]);
  const sharedProps = { data, advance, goBack };

  // The same bar as the app header, without its links: until this is done,
  // every other page sends the learner back here (utils/supabase/proxy.ts).
  return (
    <>
      <header className={`${bar.bar} ${bar.header} sticky top-0 pt-[env(safe-area-inset-top)]`}>
        <div className={bar.row}>
          <span className={bar.home}>
            <Lockup />
          </span>
          <ProgressDots currentStep={step} />
          {IS_DEV ? (
            <button type="button" onClick={() => void resetOnboarding()} className={bar.language}>
              Reset
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => void updateLanguage(language === "en" ? "th" : "en")}
            className={`${bar.language} !inline-block`}
          >
            {language === "en" ? "TH" : "EN"}
          </button>
          <span className={bar.round}>
            <UserNav user={user} />
          </span>
        </div>
      </header>

      <ToolPage>
        {step === "welcome" && (
          <WelcomePhase {...sharedProps} oauthName={oauthName} />
        )}
        {step === "interest" && <InterestPhase {...sharedProps} />}
        {step === "assessment" && (
          <AssessmentWizardPhase {...sharedProps} />
        )}
        {step === "results" && <ResultsPhase {...sharedProps} />}
        {step === "account" && (
          <AccountPhase
            {...sharedProps}
            isAnonymous={isAnonymous}
            prefill={accountPrefill}
            nextAfterOnboarding={nextAfterOnboarding}
          />
        )}
      </ToolPage>
    </>
  );
}
