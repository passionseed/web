"use client";

import { useId } from "react";

import styles from "@/components/site/tool.module.css";
import type { DateOfBirthProblem } from "@/lib/profile-completion";

export type ConsentLanguage = "en" | "th";

/** The parent's details as typed, before they are checked. */
export type GuardianDraft = { relationship: string; phone: string; approved: boolean };

export const EMPTY_GUARDIAN: GuardianDraft = { relationship: "", phone: "", approved: false };

export type GuardianErrors = Partial<Record<keyof GuardianDraft, string>>;

export const DOB_PROBLEM_COPY: Record<ConsentLanguage, Record<DateOfBirthProblem, string>> = {
  en: {
    invalid: "Please enter a valid date of birth.",
    too_young: "That year doesn't look right. Did you mix up the Thai (พ.ศ.) and Western (ค.ศ.) year?",
    too_old: "That year doesn't look right. Did you mix up the Thai (พ.ศ.) and Western (ค.ศ.) year?",
  },
  th: {
    invalid: "ใส่วันเกิดให้ครบก่อนนะ",
    too_young: "ปีเกิดดูไม่น่าใช่ ลองเช็กว่าสลับปี พ.ศ. กับ ค.ศ. หรือเปล่า",
    too_old: "ปีเกิดดูไม่น่าใช่ ลองเช็กว่าสลับปี พ.ศ. กับ ค.ศ. หรือเปล่า",
  },
};

const COPY = {
  en: {
    birthDate: "Date of Birth",
    guardianTitle: ["Parent or guardian ", "consent"],
    guardianWhy: "You are 18 or under, so a parent or guardian needs to say yes first.",
    phoneUse: "We only contact them about your safety or your account.",
    relationship: "Relationship (Mom, Dad…)",
    phone: "Phone number",
    approved: "My parent or guardian approves my use of PassionSeed and may be contacted at this number.",
    errors: {
      relationship: "Please enter relationship (e.g. Mom, Dad).",
      phone: "Please enter guardian phone number.",
      approved: "Parent or guardian approval is required.",
    },
  },
  th: {
    birthDate: "วันเกิด",
    /** The last part never breaks: browsers split ผู้ปกครอง in the middle. */
    guardianTitle: ["การอนุญาต", "จากผู้ปกครอง"],
    guardianWhy: "อายุไม่เกิน 18 ปี ต้องให้ผู้ปกครองอนุญาตก่อน",
    /** A PROMISE the founder has not confirmed yet (PS-377). */
    phoneUse: "เราจะติดต่อผู้ปกครองเฉพาะเรื่องความปลอดภัยของคุณ หรือเรื่องบัญชีเท่านั้น",
    relationship: "ความสัมพันธ์ (แม่, พ่อ…)",
    phone: "เบอร์โทรศัพท์ผู้ปกครอง",
    approved: "ผู้ปกครองอนุญาตให้ใช้ PassionSeed และยอมให้ทีมงานติดต่อที่เบอร์นี้",
    errors: {
      relationship: "ใส่ความสัมพันธ์ก่อนนะ เช่น แม่ พ่อ",
      phone: "ใส่เบอร์โทรผู้ปกครองก่อนนะ",
      approved: "ติ๊กยืนยันว่าผู้ปกครองอนุญาตแล้วก่อนนะ",
    },
  },
} as const;

/** What is still missing from the parent's details. Empty when they can be sent. */
export function guardianErrors(draft: GuardianDraft, language: ConsentLanguage): GuardianErrors {
  const copy = COPY[language].errors;
  return {
    ...(draft.relationship.trim() ? {} : { relationship: copy.relationship }),
    ...(draft.phone.trim() ? {} : { phone: copy.phone }),
    ...(draft.approved ? {} : { approved: copy.approved }),
  };
}

function FieldError({ id, message }: { id: string; message?: string }) {
  return message ? (
    <p id={id} className={styles.error}>
      {message}
    </p>
  ) : null;
}

export function BirthDateField({ value, onChange, error, language, locked }: {
  value: string;
  /** Said under a birth date that can't be changed here. */
  locked?: string;
  onChange: (value: string) => void;
  error?: string;
  language: ConsentLanguage;
}) {
  const id = useId();
  return (
    <div className="space-y-1">
      <label htmlFor={id} className={styles.label}>
        {COPY[language].birthDate} <span className="text-[#ff9d9d]">*</span>
      </label>
      <input
        id={id}
        type="date"
        autoComplete="bday"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={Boolean(locked)}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
        className={styles.input}
      />
      {locked && <p className={styles.quiet}>{locked}</p>}
      <FieldError id={`${id}-error`} message={error} />
    </div>
  );
}

export function GuardianFields({ value, onChange, errors, language, sayWhy = true }: {
  /** Off when the words above already said why a parent is needed. */
  sayWhy?: boolean;
  value: GuardianDraft;
  onChange: (value: GuardianDraft) => void;
  errors: GuardianErrors;
  language: ConsentLanguage;
}) {
  const id = useId();
  const copy = COPY[language];
  const set = (change: Partial<GuardianDraft>): void => onChange({ ...value, ...change });
  const described = (field: keyof GuardianDraft) => ({
    "aria-invalid": Boolean(errors[field]),
    "aria-describedby": errors[field] ? `${id}-${field}-error` : undefined,
  });
  return (
    <fieldset className={`${styles.form} border-t border-[var(--site-hair)] pt-6`}>
      <div>
        <h2 className={styles.subtitle}>
          {copy.guardianTitle[0]}
          <span className="whitespace-nowrap">{copy.guardianTitle[1]}</span>
        </h2>
        {sayWhy && <p className={styles.quiet}>{copy.guardianWhy}</p>}
      </div>
      <div className="space-y-1">
        <input
          aria-label={copy.relationship}
          placeholder={copy.relationship}
          value={value.relationship}
          onChange={(event) => set({ relationship: event.target.value })}
          maxLength={60}
          className={styles.input}
          {...described("relationship")}
        />
        <FieldError id={`${id}-relationship-error`} message={errors.relationship} />
      </div>
      <div className="space-y-1">
        <input
          type="tel"
          inputMode="tel"
          autoComplete="off"
          aria-label={copy.phone}
          placeholder={copy.phone}
          value={value.phone}
          onChange={(event) => set({ phone: event.target.value })}
          maxLength={24}
          className={styles.input}
          {...described("phone")}
        />
        <p className={styles.quiet}>{copy.phoneUse}</p>
        <FieldError id={`${id}-phone-error`} message={errors.phone} />
      </div>
      <div className="space-y-1 pt-1">
        <label className={styles.check}>
          <input
            type="checkbox"
            checked={value.approved}
            onChange={(event) => set({ approved: event.target.checked })}
            {...described("approved")}
          />
          <span>{copy.approved}</span>
        </label>
        <FieldError id={`${id}-approved-error`} message={errors.approved} />
      </div>
    </fieldset>
  );
}
