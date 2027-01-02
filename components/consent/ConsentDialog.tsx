"use client";

import "@/components/site/site.css";

import { useState, type FormEvent } from "react";

import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import tool from "@/components/site/tool.module.css";
import { CONSENT_COPY } from "@/lib/consent/copy";
import type { ConsentFeature, ConsentNeeds } from "@/lib/consent/features";
import { dateOfBirthProblem, normalizeDateOfBirth, requiresGuardianConsent } from "@/lib/profile-completion";

import {
  BirthDateField,
  DOB_PROBLEM_COPY,
  EMPTY_GUARDIAN,
  GuardianFields,
  guardianErrors,
  type GuardianErrors,
} from "./ConsentFields";
import styles from "./consent.module.css";

/**
 * The short ask: a birth date, and a parent's details only when they are
 * needed. "Later", Escape and a tap outside all go back to the page with
 * nothing sent.
 */
export function ConsentDialog({ feature, needs, onSettled }: {
  feature: ConsentFeature;
  needs: ConsentNeeds;
  onSettled: (answered: boolean) => void;
}) {
  const [birthDate, setBirthDate] = useState("");
  const [guardian, setGuardian] = useState(EMPTY_GUARDIAN);
  const [tried, setTried] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  // Thai students often type the Buddhist Era year.
  const gregorian = birthDate ? normalizeDateOfBirth(birthDate) : "";
  const problem = dateOfBirthProblem(gregorian);
  const asksGuardian = needs.guardian || (needs.birthDate && !problem && requiresGuardianConsent(gregorian));
  const birthDateError = needs.birthDate && problem && (tried || gregorian) ? DOB_PROBLEM_COPY.th[problem] : undefined;
  const missing: GuardianErrors = asksGuardian ? guardianErrors(guardian, "th") : {};

  async function submit(event: FormEvent): Promise<void> {
    // The dialog can sit inside another form in the React tree.
    event.preventDefault();
    event.stopPropagation();
    setTried(true);
    setError("");
    if (saving || (needs.birthDate && problem) || Object.keys(missing).length > 0) return;
    setSaving(true);
    try {
      const response = await fetch("/api/consent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(needs.birthDate ? { dateOfBirth: gregorian } : {}),
          ...(asksGuardian ? { guardian } : {}),
        }),
      });
      if (response.ok) {
        onSettled(true);
        return;
      }
      const body = (await response.json().catch(() => null)) as { error?: string } | null;
      setError(body?.error ?? CONSENT_COPY.saveErrors.save_failed);
    } catch {
      setError(CONSENT_COPY.saveErrors.save_failed);
    }
    setSaving(false);
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !saving && onSettled(false)}>
      <DialogContent hideClose className={styles.sheet} lang="th">
        <div>
          <DialogTitle className={tool.subtitle}>
            {needs.birthDate ? CONSENT_COPY.title : CONSENT_COPY.titleGuardian}
          </DialogTitle>
          <DialogDescription className={tool.quiet}>
            {needs.birthDate && (
              <>
                {CONSENT_COPY.why}
                <br />
              </>
            )}
            {CONSENT_COPY.before[feature]}
          </DialogDescription>
        </div>
        <form noValidate onSubmit={(event) => void submit(event)} className={tool.form}>
          {needs.birthDate && (
            <BirthDateField value={birthDate} onChange={setBirthDate} error={birthDateError} language="th" />
          )}
          {asksGuardian && (
            <GuardianFields value={guardian} onChange={setGuardian} errors={tried ? missing : {}} language="th" sayWhy={!needs.birthDate} />
          )}
          {error && (
            <p role="alert" className={tool.error}>
              {error}
            </p>
          )}
          <div className={styles.actions}>
            <button type="submit" disabled={saving} className="site-button w-full disabled:opacity-50">
              {saving ? CONSENT_COPY.saving : CONSENT_COPY.submit}
            </button>
            <button type="button" disabled={saving} onClick={() => onSettled(false)} className={styles.later}>
              {CONSENT_COPY.later}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
