"use client";

import { startTransition, useActionState, useState, type ReactNode, type TextareaHTMLAttributes } from "react";

import { submitKitRequest, type KitFormState } from "@/app/hackathon/elemental/airgradient/actions";
import { Body, Fine, PrimaryButton, TextInput, v } from "@/components/hackathon/elemental/share/ui";
import shell from "@/components/hackathon/elemental/share/shell.module.css";
import { EL_FONT } from "@/components/hackathon/poster/elemental/brand";
import { KIT_LIMITS, type KitField } from "@/lib/hackathon/elemental/airgradient-kits";

import { FORM_COPY } from "./copy";

const INITIAL: KitFormState = { status: "idle" };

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
  ...rest
}: Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "id"> & { id: string; label: ReactNode; hint?: string; error?: string; max: number }) {
  const [length, setLength] = useState(0);
  return (
    <div>
      <label htmlFor={id} className="mb-2 block" style={{ fontFamily: EL_FONT.body, fontSize: 16, lineHeight: "26px" }}>
        {label}
      </label>
      <textarea
        id={id}
        maxLength={max}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : `${id}-hint`}
        onChange={(e) => setLength(e.target.value.length)}
        className={`${shell.input} block min-h-[128px] w-full rounded-[2px] px-4 py-3`}
        style={{ fontFamily: EL_FONT.body, fontSize: 16, lineHeight: "24px" }}
        {...rest}
      />
      {error ? (
        <FieldError id={`${id}-error`}>{error}</FieldError>
      ) : (
        <Fine id={`${id}-hint`} className="mt-1.5">
          {hint ? `${hint} · ` : ""}
          {length}/{max}
        </Fine>
      )}
    </div>
  );
}

/** The request form. Every rule is checked again on the server (actions.ts). */
export function KitRequestForm({ boardAttached }: { boardAttached: boolean }) {
  const [state, action, pending] = useActionState(submitKitRequest, INITIAL);
  const errors: Partial<Record<KitField, string>> = state.status === "error" ? (state.errors ?? {}) : {};

  return (
    <form
      // onSubmit instead of action={...}: a form action resets every field when it returns, and a
      // validation error should keep what the team wrote.
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => action(data));
      }}
      className="space-y-6"
      noValidate
    >
      <fieldset>
        <legend className="mb-2" style={{ fontFamily: EL_FONT.body, fontSize: 16, lineHeight: "26px" }}>
          {FORM_COPY.kitType}
        </legend>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {(["outdoor", "indoor"] as const).map((type) => (
            <label
              key={type}
              className="flex min-h-[52px] cursor-pointer items-center gap-3 rounded-[2px] px-4 has-[:checked]:shadow-[inset_0_0_0_2px_var(--el-focus)]"
              style={{ boxShadow: `inset 0 0 0 1px var(--el-input-border)`, fontFamily: EL_FONT.body, fontSize: 16 }}
            >
              <input type="radio" name="kitType" value={type} required className="h-4 w-4 accent-[var(--el-action)]" aria-describedby="kitType-error" />
              {FORM_COPY[type]}
            </label>
          ))}
        </div>
        <FieldError id="kitType-error">{errors.kitType}</FieldError>
      </fieldset>

      <TextArea id="why" name="why" label={FORM_COPY.why} hint={FORM_COPY.whyHint} max={KIT_LIMITS.why.max} error={errors.why} required />
      <TextArea id="how" name="how" label={FORM_COPY.how} hint={FORM_COPY.howHint} max={KIT_LIMITS.how.max} error={errors.how} required />
      <TextArea id="data" name="data" label={FORM_COPY.data} hint={FORM_COPY.dataHint} max={KIT_LIMITS.data.max} error={errors.data} required />

      <fieldset className="space-y-4 border-t pt-6" style={{ borderColor: v.rule }}>
        <legend className="sr-only">{FORM_COPY.shipping}</legend>
        <div>
          <p style={{ fontFamily: EL_FONT.body, fontWeight: 600, fontSize: 18, lineHeight: "28px" }}>{FORM_COPY.shipping}</p>
          <Fine className="mt-1">{FORM_COPY.shippingNote}</Fine>
        </div>
        <TextInput
          id="recipientName"
          name="recipientName"
          label={FORM_COPY.recipientName}
          autoComplete="name"
          maxLength={KIT_LIMITS.recipientName.max}
          error={errors.recipientName}
          required
        />
        <TextArea
          id="address"
          name="address"
          label={FORM_COPY.address}
          autoComplete="street-address"
          max={KIT_LIMITS.address.max}
          error={errors.address}
          rows={3}
          required
        />
        <TextInput
          id="phone"
          name="phone"
          type="tel"
          inputMode="tel"
          label={FORM_COPY.phone}
          autoComplete="tel"
          maxLength={KIT_LIMITS.phone.max}
          error={errors.phone}
          required
        />
      </fieldset>

      <Body secondary>{boardAttached ? FORM_COPY.board : FORM_COPY.noBoard}</Body>

      {state.status === "error" && (
        <p role="alert" style={{ fontFamily: EL_FONT.body, fontSize: 16, lineHeight: "26px", color: v.error }}>
          {state.message}
        </p>
      )}

      <PrimaryButton type="submit" full disabled={pending}>
        {pending ? FORM_COPY.sending : FORM_COPY.submit}
      </PrimaryButton>
    </form>
  );
}
