"use client";

import { startTransition, useActionState, useState } from "react";

import { submitPrizeClaim, type PrizeFormState } from "@/app/hackathon/elemental/airgradient/claim/actions";
import { Body, Fine, PrimaryButton, SecondaryButton, TextInput, v } from "@/components/hackathon/elemental/share/ui";
import shell from "@/components/hackathon/elemental/share/shell.module.css";
import { EL_FONT } from "@/components/hackathon/poster/elemental/brand";
import { MONITOR_NAME, PRIZE_LIMITS, type PrizeChoice, type PrizeField } from "@/lib/hackathon/elemental/airgradient-prizes";
import type { KitType } from "@/lib/hackathon/elemental/airgradient-kits";

import { CLAIM_FORM } from "./claim-copy";

const INITIAL: PrizeFormState = { status: "idle" };

function FieldError({ id, children }: { id: string; children?: string }) {
  if (!children) return null;
  return (
    <p id={id} role="alert" className="mt-1.5" style={{ fontFamily: EL_FONT.body, fontSize: 14, lineHeight: "22px", color: v.error }}>
      {children}
    </p>
  );
}

function AddressField({ error }: { error?: string }) {
  return (
    <div>
      <label htmlFor="address" className="mb-2 block" style={{ fontFamily: EL_FONT.body, fontSize: 16, lineHeight: "26px" }}>
        {CLAIM_FORM.address}
      </label>
      <textarea
        id="address"
        name="address"
        rows={3}
        maxLength={PRIZE_LIMITS.address.max}
        autoComplete="street-address"
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? "address-error" : "address-hint"}
        className={`${shell.input} block min-h-[104px] w-full rounded-[2px] px-4 py-3`}
        style={{ fontFamily: EL_FONT.body, fontSize: 16, lineHeight: "24px" }}
        required
      />
      {error ? (
        <FieldError id="address-error">{error}</FieldError>
      ) : (
        <Fine id="address-hint" className="mt-1.5">
          {CLAIM_FORM.addressHint}
        </Fine>
      )}
    </div>
  );
}

function ChoiceOption({ value, title, hint, onPick }: { value: PrizeChoice; title: string; hint: string; onPick: (c: PrizeChoice) => void }) {
  return (
    <label
      className="flex min-h-[64px] cursor-pointer items-start gap-3 rounded-[2px] px-4 py-3 has-[:checked]:shadow-[inset_0_0_0_2px_var(--el-focus)]"
      style={{ boxShadow: `inset 0 0 0 1px var(--el-input-border)`, fontFamily: EL_FONT.body, fontSize: 16 }}
    >
      <input
        type="radio"
        name="choice"
        value={value}
        required
        onChange={() => onPick(value)}
        className="mt-1 h-4 w-4 shrink-0 accent-[var(--el-action)]"
        aria-describedby="choice-error"
      />
      <span>
        <span className="block" style={{ lineHeight: "24px" }}>
          {title}
        </span>
        <span className="block" style={{ fontSize: 14, lineHeight: "22px", color: v.secondary }}>
          {hint}
        </span>
      </span>
    </label>
  );
}

/**
 * Monitor or credit, then the details for that option only. Every rule is
 * checked again on the server (claim/actions.ts). The form starts empty: the
 * team's saved details are never sent back to the browser.
 */
export function PrizeClaimForm({ monitor }: { monitor: KitType }) {
  // A new key starts a fresh, empty form after a save ("change the answer").
  const [round, setRound] = useState(0);
  return <ClaimForm key={round} monitor={monitor} onAgain={() => setRound((n) => n + 1)} />;
}

function ClaimForm({ monitor, onAgain }: { monitor: KitType; onAgain: () => void }) {
  const [state, action, pending] = useActionState(submitPrizeClaim, INITIAL);
  const [choice, setChoice] = useState<PrizeChoice | null>(null);
  const errors: Partial<Record<PrizeField, string>> = state.status === "error" ? (state.errors ?? {}) : {};

  if (state.status === "saved") {
    return (
      <div role="status" className="space-y-4">
        <Body>{CLAIM_FORM.saved}</Body>
        <SecondaryButton onClick={onAgain}>{CLAIM_FORM.again}</SecondaryButton>
      </div>
    );
  }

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
          {CLAIM_FORM.choice}
        </legend>
        <div className="grid grid-cols-1 gap-2">
          <ChoiceOption value="monitor" title={`${CLAIM_FORM.monitor}: ${MONITOR_NAME[monitor]}`} hint={CLAIM_FORM.monitorHint} onPick={setChoice} />
          <ChoiceOption value="credit" title={CLAIM_FORM.credit} hint={CLAIM_FORM.creditHint} onPick={setChoice} />
        </div>
        <FieldError id="choice-error">{errors.choice}</FieldError>
      </fieldset>

      {choice === "monitor" && (
        <fieldset className="space-y-4 border-t pt-6" style={{ borderColor: v.rule }}>
          <legend className="sr-only">{CLAIM_FORM.delivery}</legend>
          <div>
            <p style={{ fontFamily: EL_FONT.body, fontWeight: 600, fontSize: 18, lineHeight: "28px" }}>{CLAIM_FORM.delivery}</p>
            <Fine className="mt-1">{CLAIM_FORM.deliveryNote}</Fine>
          </div>
          <TextInput
            id="recipientName"
            name="recipientName"
            label={CLAIM_FORM.recipientName}
            autoComplete="name"
            maxLength={PRIZE_LIMITS.recipientName.max}
            error={errors.recipientName}
            required
          />
          <TextInput
            id="phone"
            name="phone"
            type="tel"
            inputMode="tel"
            label={CLAIM_FORM.phone}
            autoComplete="tel"
            maxLength={PRIZE_LIMITS.phone.max}
            error={errors.phone}
            required
          />
          <AddressField error={errors.address} />
          <TextInput
            id="postalCode"
            name="postalCode"
            inputMode="numeric"
            label={CLAIM_FORM.postalCode}
            autoComplete="postal-code"
            maxLength={5}
            error={errors.postalCode}
            required
          />
          <TextInput id="note" name="note" label={CLAIM_FORM.note} hint={CLAIM_FORM.noteHint} maxLength={PRIZE_LIMITS.note.max} error={errors.note} />
        </fieldset>
      )}

      {choice === "credit" && (
        <fieldset className="space-y-4 border-t pt-6" style={{ borderColor: v.rule }}>
          <legend className="sr-only">{CLAIM_FORM.email}</legend>
          <TextInput
            id="email"
            name="email"
            type="email"
            inputMode="email"
            label={CLAIM_FORM.email}
            hint={CLAIM_FORM.emailNote}
            autoComplete="email"
            maxLength={PRIZE_LIMITS.email.max}
            error={errors.email}
            required
          />
        </fieldset>
      )}

      {state.status === "error" && (
        <p role="alert" style={{ fontFamily: EL_FONT.body, fontSize: 16, lineHeight: "26px", color: v.error }}>
          {state.message}
        </p>
      )}

      {choice && (
        <PrimaryButton type="submit" full disabled={pending}>
          {pending ? CLAIM_FORM.sending : CLAIM_FORM.submit}
        </PrimaryButton>
      )}
    </form>
  );
}
