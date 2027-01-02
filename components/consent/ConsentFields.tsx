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
    too_young: "That date looks too recent. Please check the year of your birth.",
    too_old: "That date looks too far back. Please check the year of your birth.",
  },
  th: {
    invalid: "กรุณาใส่วันเกิดให้ถูกต้อง",
    too_young: "วันเกิดนี้ดูใหม่เกินไป ลองเช็กปีเกิดอีกครั้งนะ",
    too_old: "วันเกิดนี้ดูเก่าเกินไป ลองเช็กปีเกิดอีกครั้งนะ",
  },
};

const COPY = {
  en: {
    birthDate: "Date of Birth",
    guardianTitle: ["Parent or guardian ", "consent"],
    guardianWhy: "Required because you are 18 or under.",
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
    guardianTitle: ["ข้อมูลและคำยินยอม", "จากผู้ปกครอง"],
    guardianWhy: "จำเป็นต้องระบุเนื่องจากอายุไม่เกิน 18 ปี",
    relationship: "ความสัมพันธ์ (แม่, พ่อ…)",
    phone: "เบอร์โทรศัพท์ผู้ปกครอง",
    approved: "ผู้ปกครองอนุญาตให้ใช้ PassionSeed และยินยอมให้ติดต่อที่เบอร์นี้",
    errors: {
      relationship: "กรุณาระบุความสัมพันธ์ (เช่น แม่, พ่อ)",
      phone: "กรุณากรอกเบอร์โทรผู้ปกครอง",
      approved: "กรุณายืนยันการอนุญาตจากผู้ปกครอง",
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

export function BirthDateField({ value, onChange, error, language }: {
  value: string;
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
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
        className={styles.input}
      />
      <FieldError id={`${id}-error`} message={error} />
    </div>
  );
}

export function GuardianFields({ value, onChange, errors, language }: {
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
        <p className={styles.quiet}>{copy.guardianWhy}</p>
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
