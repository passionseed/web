"use client";

import Link from "next/link";
import { useRef, useState, type FormEvent, type ReactNode, type TextareaHTMLAttributes } from "react";

import { Body, Fine, H2, PrimaryButton, TextInput, v } from "@/components/hackathon/elemental/share/ui";
import shell from "@/components/hackathon/elemental/share/shell.module.css";
import { EL_FONT } from "@/components/hackathon/poster/elemental/brand";
import {
  RFW_LIMITS,
  RFW_STAGES,
  RFW_TEAM_SIZES,
  RFW_WIN_YEARS,
  needsParent,
  rfwApplicationSchema,
  toRfwErrors,
  type RfwErrors,
  type RfwField,
} from "@/lib/rfw/application";

import { FORM_COPY } from "./copy";

type Values = {
  contestName: string;
  award: string;
  winYear: string;
  teamSize: string;
  proofUrl: string;
  project: string;
  business: string;
  fullName: string;
  nickname: string;
  stage: string;
  school: string;
  email: string;
  phone: string;
  parentName: string;
  parentPhone: string;
  parentAware: boolean;
  consent: boolean;
  website: string;
};

const EMPTY: Values = {
  contestName: "",
  award: "",
  winYear: "",
  teamSize: "",
  proofUrl: "",
  project: "",
  business: "",
  fullName: "",
  nickname: "",
  stage: "",
  school: "",
  email: "",
  phone: "",
  parentName: "",
  parentPhone: "",
  parentAware: false,
  consent: false,
  website: "",
};

const LABEL = { fontFamily: EL_FONT.body, fontSize: 16, lineHeight: "26px" } as const;

function FieldError({ id, children }: { id: string; children?: string }) {
  if (!children) return null;
  return (
    <p id={id} role="alert" className="mt-1.5" style={{ fontFamily: EL_FONT.body, fontSize: 14, lineHeight: "22px", color: v.error }}>
      {children}
    </p>
  );
}

function TextArea({
  id,
  label,
  hint,
  error,
  max,
  value,
  ...rest
}: Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "id"> & { id: string; label: ReactNode; hint?: string; error?: string; max: number; value: string }) {
  return (
    <div>
      <label htmlFor={id} className="mb-2 block" style={LABEL}>
        {label}
      </label>
      <textarea
        id={id}
        name={id}
        maxLength={max}
        value={value}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : `${id}-hint`}
        className={`${shell.input} block min-h-[120px] w-full rounded-[2px] px-4 py-3`}
        style={{ fontFamily: EL_FONT.body, fontSize: 16, lineHeight: "24px" }}
        {...rest}
      />
      {error ? (
        <FieldError id={`${id}-error`}>{error}</FieldError>
      ) : (
        <Fine id={`${id}-hint`} className="mt-1.5">
          {hint ? `${hint} · ` : ""}
          {value.length}/{max}
        </Fine>
      )}
    </div>
  );
}

/** One choice out of a few, as tappable tiles (52px), like the kit form's. */
function Choice({
  name,
  legend,
  options,
  value,
  error,
  onChange,
  columns = "grid-cols-2 sm:grid-cols-4",
}: {
  name: RfwField;
  legend: string;
  options: readonly { value: string; label: string }[];
  value: string;
  error?: string;
  onChange: (value: string) => void;
  columns?: string;
}) {
  return (
    <fieldset aria-invalid={error ? true : undefined}>
      <legend className="mb-2" style={LABEL}>
        {legend}
      </legend>
      <div className={`grid gap-2 ${columns}`}>
        {options.map((option) => (
          <label
            key={option.value}
            className="flex min-h-[52px] cursor-pointer items-center gap-3 rounded-[2px] px-4 has-[:checked]:shadow-[inset_0_0_0_2px_var(--el-focus)] has-[:focus-visible]:shadow-[inset_0_0_0_2px_var(--el-focus)]"
            style={{ boxShadow: "inset 0 0 0 1px var(--el-input-border)", fontFamily: EL_FONT.body, fontSize: 16 }}
          >
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
              className="h-4 w-4 shrink-0 accent-[var(--el-action)]"
              aria-describedby={error ? `${name}-error` : undefined}
            />
            {option.label}
          </label>
        ))}
      </div>
      <FieldError id={`${name}-error`}>{error}</FieldError>
    </fieldset>
  );
}

function Check({ id, checked, error, onChange, children }: { id: RfwField; checked: boolean; error?: string; onChange: (checked: boolean) => void; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="flex cursor-pointer items-start gap-3" style={LABEL}>
        <input
          id={id}
          name={id}
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          className="mt-1 h-5 w-5 shrink-0 accent-[var(--el-action)]"
        />
        <span>{children}</span>
      </label>
      <FieldError id={`${id}-error`}>{error}</FieldError>
    </div>
  );
}

function Group({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <fieldset className="space-y-6 border-t pt-8" style={{ borderColor: v.rule }}>
      <legend className="sr-only">{title}</legend>
      <div aria-hidden="true">
        <p style={{ fontFamily: EL_FONT.display, fontWeight: 300, fontSize: 24, lineHeight: 1.3 }}>{title}</p>
        {note && <Fine className="mt-1">{note}</Fine>}
      </div>
      {children}
    </fieldset>
  );
}

/** Moves to the first field with an error so a phone user sees it. */
function revealFirstError(form: HTMLFormElement | null) {
  requestAnimationFrame(() => {
    const target = form?.querySelector<HTMLElement>('[aria-invalid="true"]');
    if (!target) return;
    target.scrollIntoView({ behavior: "smooth", block: "center" });
    const focusable = target.matches("input, textarea") ? target : target.querySelector<HTMLElement>("input, textarea");
    focusable?.focus({ preventScroll: true });
  });
}

/** ?src= or utm_source on the page link, so staff can see which post brought the applicant. */
function sourceFromUrl(): string {
  const params = new URLSearchParams(window.location.search);
  return (params.get("src") ?? params.get("utm_source") ?? "").slice(0, RFW_LIMITS.source);
}

function Done({ email }: { email: string }) {
  return (
    <div role="status" className="border-t pt-8" style={{ borderColor: v.rule }}>
      <H2>{FORM_COPY.doneTitle}</H2>
      <Body className="mt-3">{FORM_COPY.done(email)}</Body>
      <Link href="/" className="mt-6 inline-flex min-h-11 items-center underline underline-offset-4" style={{ fontFamily: EL_FONT.body, color: v.secondary }}>
        {FORM_COPY.doneBack}
      </Link>
    </div>
  );
}

/** The Request for Winners application. Every rule is checked again on the server (POST /api/rfw/apply). */
export function RfwApplyForm() {
  const formRef = useRef<HTMLFormElement>(null);
  const [values, setValues] = useState<Values>(EMPTY);
  const [errors, setErrors] = useState<RfwErrors>({});
  const [status, setStatus] = useState<"idle" | "sending" | "done">("idle");
  const [message, setMessage] = useState<string | null>(null);
  const parent = needsParent(values.stage);

  function set<K extends keyof Values>(field: K, value: Values[K]) {
    setValues((prev) => ({ ...prev, [field]: value }));
    if (errors[field as RfwField]) setErrors((prev) => ({ ...prev, [field]: undefined }));
  }

  function text(field: keyof Values) {
    return {
      value: values[field] as string,
      onChange: (e: { target: { value: string } }) => set(field, e.target.value as Values[typeof field]),
      error: errors[field as RfwField],
    };
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setMessage(null);
    const payload = { ...values, source: sourceFromUrl() };
    const parsed = rfwApplicationSchema.safeParse(payload);
    if (!parsed.success) {
      setErrors(toRfwErrors(parsed.error));
      setMessage(FORM_COPY.fix);
      revealFirstError(formRef.current);
      return;
    }

    setStatus("sending");
    try {
      const res = await fetch("/api/rfw/apply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = await res.json().catch(() => ({}));
      if (res.status === 422 && body.fields) {
        setErrors(body.fields);
        setMessage(FORM_COPY.fix);
        setStatus("idle");
        revealFirstError(formRef.current);
        return;
      }
      if (res.status === 410) {
        setMessage(FORM_COPY.closed);
        setStatus("idle");
        return;
      }
      if (res.status === 503) {
        setMessage(FORM_COPY.notSetUp);
        setStatus("idle");
        return;
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setStatus("done");
    } catch (error) {
      console.error("[rfw] submit failed", error instanceof Error ? error.message : "error");
      setMessage(FORM_COPY.failed);
      setStatus("idle");
    }
  }

  if (status === "done") return <Done email={values.email.trim().toLowerCase()} />;

  return (
    <form ref={formRef} onSubmit={submit} noValidate className="space-y-10">
      <Group title={FORM_COPY.winTitle}>
        <TextInput id="contestName" name="contestName" label={FORM_COPY.contestName} hint={FORM_COPY.contestNameHint} maxLength={RFW_LIMITS.contestName} {...text("contestName")} />
        <TextInput id="award" name="award" label={FORM_COPY.award} hint={FORM_COPY.awardHint} maxLength={RFW_LIMITS.award} {...text("award")} />
        <Choice name="winYear" legend={FORM_COPY.winYear} options={RFW_WIN_YEARS} value={values.winYear} error={errors.winYear} onChange={(value) => set("winYear", value)} />
        <Choice
          name="teamSize"
          legend={FORM_COPY.teamSize}
          options={RFW_TEAM_SIZES}
          value={values.teamSize}
          error={errors.teamSize}
          onChange={(value) => set("teamSize", value)}
          columns="grid-cols-2 sm:grid-cols-3"
        />
        <TextArea id="project" label={FORM_COPY.project} hint={FORM_COPY.projectHint} max={RFW_LIMITS.project.max} {...text("project")} />
        <TextArea id="business" label={FORM_COPY.business} hint={FORM_COPY.businessHint} max={RFW_LIMITS.business.max} {...text("business")} />
        <TextInput
          id="proofUrl"
          name="proofUrl"
          type="url"
          inputMode="url"
          label={FORM_COPY.proofUrl}
          hint={FORM_COPY.proofUrlHint}
          placeholder="https://"
          maxLength={RFW_LIMITS.proofUrl}
          {...text("proofUrl")}
        />
      </Group>

      <Group title={FORM_COPY.youTitle}>
        <div className="grid gap-6 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <TextInput id="fullName" name="fullName" label={FORM_COPY.fullName} autoComplete="name" maxLength={RFW_LIMITS.fullName} {...text("fullName")} />
          <TextInput id="nickname" name="nickname" label={FORM_COPY.nickname} autoComplete="nickname" maxLength={RFW_LIMITS.nickname} {...text("nickname")} />
        </div>
        <Choice
          name="stage"
          legend={FORM_COPY.stage}
          options={RFW_STAGES}
          value={values.stage}
          error={errors.stage}
          onChange={(value) => set("stage", value)}
          columns="grid-cols-2 sm:grid-cols-3"
        />
        <TextInput id="school" name="school" label={FORM_COPY.school} autoComplete="organization" maxLength={RFW_LIMITS.school} {...text("school")} />
        <div className="grid gap-6 sm:grid-cols-2">
          <TextInput
            id="email"
            name="email"
            type="email"
            inputMode="email"
            label={FORM_COPY.email}
            hint={FORM_COPY.emailHint}
            autoComplete="email"
            maxLength={RFW_LIMITS.email}
            {...text("email")}
          />
          <TextInput id="phone" name="phone" type="tel" inputMode="tel" label={FORM_COPY.phone} autoComplete="tel" maxLength={RFW_LIMITS.phone} {...text("phone")} />
        </div>
      </Group>

      {parent && (
        <Group title={FORM_COPY.parentTitle} note={FORM_COPY.parentNote}>
          <div className="grid gap-6 sm:grid-cols-2">
            <TextInput id="parentName" name="parentName" label={FORM_COPY.parentName} maxLength={RFW_LIMITS.parentName} {...text("parentName")} />
            <TextInput id="parentPhone" name="parentPhone" type="tel" inputMode="tel" label={FORM_COPY.parentPhone} maxLength={RFW_LIMITS.phone} {...text("parentPhone")} />
          </div>
          <Check id="parentAware" checked={values.parentAware} error={errors.parentAware} onChange={(checked) => set("parentAware", checked)}>
            {FORM_COPY.parentAware}
          </Check>
        </Group>
      )}

      <div className="space-y-6 border-t pt-8" style={{ borderColor: v.rule }}>
        {/* Honeypot: hidden from people and screen readers; bots fill it. */}
        <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
          <label htmlFor="website">Website</label>
          <input id="website" name="website" tabIndex={-1} autoComplete="off" value={values.website} onChange={(e) => set("website", e.target.value)} />
        </div>
        <Check id="consent" checked={values.consent} error={errors.consent} onChange={(checked) => set("consent", checked)}>
          {FORM_COPY.consent}
        </Check>
        {message && (
          <p role="alert" style={{ fontFamily: EL_FONT.body, fontSize: 16, lineHeight: "26px", color: v.error }}>
            {message}
          </p>
        )}
        <PrimaryButton type="submit" full disabled={status === "sending"}>
          {status === "sending" ? FORM_COPY.sending : FORM_COPY.submit}
        </PrimaryButton>
      </div>
    </form>
  );
}
