"use client";

import { useState } from "react";
import { AlertCircle, Loader2 } from "lucide-react";

import { birthDateIsFixed } from "@/lib/consent/birthDate";
import { CONSENT_COPY } from "@/lib/consent/copy";
import { Wordmark } from "@/components/brand/Wordmark";
import {
  BirthDateField,
  DOB_PROBLEM_COPY,
  EMPTY_GUARDIAN,
  GuardianFields,
  guardianErrors,
  type GuardianErrors,
} from "@/components/consent/ConsentFields";
import styles from "@/components/site/tool.module.css";
import { PhaseShell } from "../components/phase-shell";
import {
  dateOfBirthProblem,
  normalizeDateOfBirth,
  requiresGuardianConsent,
} from "@/lib/profile-completion";
import type { CollectedData, OnboardingStep } from "@/types/onboarding";

export type AccountPrefill = {
  full_name: string | null;
  username: string | null;
  date_of_birth: string | null;
  education_level: "high_school" | "university" | "unaffiliated" | null;
};

interface Props {
  data: CollectedData;
  advance: (_step: OnboardingStep, _updates: Partial<CollectedData>) => void;
  goBack: () => void | Promise<void>;
  isAnonymous: boolean;
  prefill?: AccountPrefill | null;
  /** Same-origin path to land on after onboarding, e.g. a lobby join link. */
  nextAfterOnboarding?: string | null;
}

const EDUCATION_COPY = {
  en: {
    high_school: "High School",
    university: "University",
    unaffiliated: "Other",
  },
  th: {
    high_school: "ม.ปลาย",
    university: "มหาวิทยาลัย",
    unaffiliated: "อื่นๆ",
  },
} as const;

export function AccountPhase({
  data,
  isAnonymous,
  goBack,
  prefill,
  nextAfterOnboarding,
}: Props) {
  const [fullName, setFullName] = useState(
    () => prefill?.full_name?.trim() || data.name?.trim() || ""
  );
  const [username, setUsername] = useState(
    () => prefill?.username?.trim() || ""
  );
  const [dob, setDob] = useState(() => prefill?.date_of_birth || "");
  const [education, setEducation] = useState<
    "high_school" | "university" | "unaffiliated"
  >(prefill?.education_level || "high_school");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [guardian, setGuardian] = useState(EMPTY_GUARDIAN);
  const [guardianMissing, setGuardianMissing] = useState<GuardianErrors>({});
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  const isEn = (data.language || "th") === "en";
  const educationCopy = EDUCATION_COPY[isEn ? "en" : "th"];
  // Thai students often type the Buddhist Era year; store it as Gregorian.
  const normalizedDob = dob ? normalizeDateOfBirth(dob) : "";
  const dobProblem = normalizedDob ? dateOfBirthProblem(normalizedDob) : null;
  const needsGuardian = Boolean(
    normalizedDob && !dobProblem && requiresGuardianConsent(normalizedDob)
  );
  // Shown live, so a bad saved date is flagged before the learner submits.
  const dobError =
    fieldErrors.dob ||
    (dobProblem ? DOB_PROBLEM_COPY[isEn ? "en" : "th"][dobProblem] : "");

  const validate = (): boolean => {
    const errors: Record<string, string> = {};

    if (!fullName.trim()) {
      errors.fullName = isEn
        ? "Please enter your full name."
        : "ใส่ชื่อ-นามสกุลก่อนนะ";
    }

    if (!username.trim()) {
      errors.username = isEn
        ? "Please choose a username."
        : "ตั้งชื่อผู้ใช้ก่อนนะ";
    } else if (username.trim().length < 3) {
      errors.username = isEn
        ? "Username must be at least 3 characters."
        : "ชื่อผู้ใช้ต้องมีอย่างน้อย 3 ตัวอักษร";
    }

    if (!dob) {
      errors.dob = isEn
        ? "Please select your date of birth."
        : "ใส่วันเกิดก่อนนะ";
    } else if (dobProblem) {
      errors.dob = DOB_PROBLEM_COPY[isEn ? "en" : "th"][dobProblem];
    }

    if (isAnonymous) {
      if (!email.trim() || !email.includes("@")) {
        errors.email = isEn
          ? "Please enter a valid email address."
          : "เช็กอีเมลอีกครั้งนะ";
      }
      if (!password || password.length < 8) {
        errors.password = isEn
          ? "Password must be at least 8 characters."
          : "รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร";
      }
    }

    const missing = needsGuardian ? guardianErrors(guardian, isEn ? "en" : "th") : {};
    setGuardianMissing(missing);

    setFieldErrors(errors);
    if (Object.keys(errors).length > 0 || Object.keys(missing).length > 0) {
      setError(
        isEn
          ? "Please fill in all required fields."
          : "ใส่ข้อมูลให้ครบก่อนนะ"
      );
      return false;
    }

    return true;
  };

  const handleSubmit = async (event?: React.FormEvent) => {
    if (event) {
      event.preventDefault();
    }

    if (!validate()) {
      return;
    }

    setLoading(true);
    setError("");

    const collected = {
      ...data,
      name: fullName.trim() || data.name,
    };

    const body: Record<string, unknown> = {
      username: username.trim().toLowerCase(),
      full_name: fullName.trim(),
      date_of_birth: normalizedDob,
      education_level: education,
      preferred_language: data.language || "th",
      interests: data.interests || [],
      collected_data: collected,
    };

    if (isAnonymous) {
      body.email = email.trim().toLowerCase();
      body.password = password;
    }

    if (needsGuardian) {
      body.guardian_phone = guardian.phone.trim();
      body.guardian_relationship = guardian.relationship.trim();
      body.guardian_approved = true;
    }

    try {
      const response = await fetch("/api/onboarding/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      const json = (await response.json().catch(() => null)) as {
        error?: string;
        code?: string;
        ok?: boolean;
      } | null;

      if (!response.ok) {
        if (response.status === 401) {
          setError(isEn ? "Wrong password." : "รหัสผ่านไม่ถูกต้อง");
        } else if (json?.code === "birth_date_on_record") {
          setError(json.error ?? "");
        } else if (response.status === 409) {
          setError(
            isEn
              ? "This username is already taken. Please try another."
              : "ชื่อผู้ใช้นี้มีคนใช้แล้ว ลองชื่ออื่นนะ"
          );
          setFieldErrors((prev) => ({
            ...prev,
            username: isEn ? "Username taken" : "ชื่อผู้ใช้ซ้ำ",
          }));
        } else {
          setError(
            json?.error ||
              (isEn ? "Something went wrong. Please try again." : "บันทึกไม่สำเร็จ ลองใหม่อีกครั้งนะ")
          );
        }
        return;
      }

      // Hard redirect to ensure full reload of session cookies and profile.
      // Honors the join link the user arrived from, when there was one.
      window.location.assign(nextAfterOnboarding ?? "/me");
    } catch {
      setError(
        isEn
          ? "Network error. Please check your connection and try again."
          : "เชื่อมต่อไม่ได้ ลองใหม่อีกครั้งนะ"
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <PhaseShell
      title={
        isEn
          ? "Last step: save your progress"
          : "ขั้นตอนสุดท้าย บันทึกความคืบหน้า"
      }
      subtitle={
        isAnonymous
          ? isEn
            ? "Create your account to save everything."
            : "สร้างบัญชีเพื่อบันทึกทุกอย่าง"
          : isEn
            ? "Complete your profile."
            : "ตั้งค่าโปรไฟล์ให้เสร็จ"
      }
      backLabel={isEn ? "Back" : "ย้อนกลับ"}
      onBack={() => {
        void goBack();
      }}
      footer={
        <button
          type="button"
          onClick={() => void handleSubmit()}
          disabled={loading}
          className="site-button w-full disabled:opacity-50"
        >
          {loading ? (
            <span className="flex items-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>{isEn ? "Saving..." : "กำลังบันทึก..."}</span>
            </span>
          ) : (
            <span>
              {isEn ? "Go to " : "ไปที่ "}
              <Wordmark />
            </span>
          )}
        </button>
      }
    >
      <form
        id="onboard-account-form"
        noValidate
        onSubmit={(e) => void handleSubmit(e)}
        className={styles.form}
      >
        {error && (
          <div role="alert" className={`${styles.error} flex items-start gap-2.5`}>
            <AlertCircle className="mt-1 h-4 w-4 shrink-0" />
            <p className="flex-1">{error}</p>
          </div>
        )}

        {isAnonymous ? (
          <>
            <div className="space-y-1">
              <label className={styles.label}>
                {isEn ? "Email" : "อีเมล"} <span className="text-[#ff9d9d]">*</span>
              </label>
              <input
                type="email"
                autoComplete="email"
                placeholder={isEn ? "name@example.com" : "อีเมลของคุณ"}
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value);
                  if (fieldErrors.email) {
                    setFieldErrors((prev) => ({ ...prev, email: "" }));
                  }
                }}
                aria-invalid={Boolean(fieldErrors.email)}
                className={styles.input}
              />
              {fieldErrors.email && (
                <p className={styles.error}>{fieldErrors.email}</p>
              )}
            </div>

            <div className="space-y-1">
              <label className={styles.label}>
                {isEn ? "Password" : "รหัสผ่าน"} <span className="text-[#ff9d9d]">*</span>
              </label>
              <input
                type="password"
                autoComplete="new-password"
                placeholder={
                  isEn
                    ? "Password (min 8 characters)"
                    : "รหัสผ่าน (อย่างน้อย 8 ตัว)"
                }
                value={password}
                onChange={(event) => {
                  setPassword(event.target.value);
                  if (fieldErrors.password) {
                    setFieldErrors((prev) => ({ ...prev, password: "" }));
                  }
                }}
                aria-invalid={Boolean(fieldErrors.password)}
                className={styles.input}
              />
              {fieldErrors.password && (
                <p className={styles.error}>{fieldErrors.password}</p>
              )}
            </div>
          </>
        ) : null}

        <div className="space-y-1">
          <label className={styles.label}>
            {isEn ? "Full Name" : "ชื่อ-นามสกุล"} <span className="text-[#ff9d9d]">*</span>
          </label>
          <input
            autoComplete="name"
            placeholder={isEn ? "Your name" : "ชื่อและนามสกุล"}
            value={fullName}
            onChange={(event) => {
              setFullName(event.target.value);
              if (fieldErrors.fullName) {
                setFieldErrors((prev) => ({ ...prev, fullName: "" }));
              }
            }}
            aria-invalid={Boolean(fieldErrors.fullName)}
                className={styles.input}
          />
          {fieldErrors.fullName && (
            <p className={styles.error}>{fieldErrors.fullName}</p>
          )}
        </div>

        <div className="space-y-1">
          <label className={styles.label}>
            {isEn ? "Username" : "ชื่อผู้ใช้"} <span className="text-[#ff9d9d]">*</span>
          </label>
          <input
            autoComplete="username"
            placeholder={isEn ? "username" : "ชื่อผู้ใช้ (ภาษาอังกฤษ/ตัวเลข)"}
            value={username}
            onChange={(event) => {
              setUsername(
                event.target.value.toLowerCase().replace(/[^a-z0-9_]/g, "")
              );
              if (fieldErrors.username) {
                setFieldErrors((prev) => ({ ...prev, username: "" }));
              }
            }}
            aria-invalid={Boolean(fieldErrors.username)}
                className={styles.input}
          />
          {fieldErrors.username && (
            <p className={styles.error}>{fieldErrors.username}</p>
          )}
        </div>

        <BirthDateField
          locked={birthDateIsFixed(prefill?.date_of_birth) ? CONSENT_COPY.birthDateOnRecord : undefined}
          value={dob}
          onChange={(value) => {
            setDob(value);
            if (fieldErrors.dob) {
              setFieldErrors((prev) => ({ ...prev, dob: "" }));
            }
          }}
          error={dobError || undefined}
          language={isEn ? "en" : "th"}
        />

        <div>
          <label className={styles.label}>
            {isEn ? "Education level" : "ระดับการศึกษา"}
          </label>
          <div className="grid grid-cols-3 gap-2">
            {(["high_school", "university", "unaffiliated"] as const).map(
              (level) => (
                <button
                  key={level}
                  type="button"
                  onClick={() => setEducation(level)}
                  aria-pressed={education === level}
                  className={`${styles.choice} justify-center rounded-xl`}
                >
                  {educationCopy[level]}
                </button>
              )
            )}
          </div>
        </div>

        {needsGuardian ? (
          <GuardianFields
            value={guardian}
            onChange={(next) => {
              setGuardian(next);
              setGuardianMissing({});
            }}
            errors={guardianMissing}
            language={isEn ? "en" : "th"}
          />
        ) : null}
      </form>
    </PhaseShell>
  );
}

