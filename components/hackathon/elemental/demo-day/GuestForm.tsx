"use client";

import { startTransition, useActionState, useEffect, useRef, useState, type ReactNode } from "react";

import { submitGuestSignup, type GuestFormState } from "@/app/hackathon/elemental/demo-day/guest/actions";
import { Body, Fine, H2, PrimaryButton, SecondaryButton, TextInput, v } from "@/components/hackathon/elemental/share/ui";
import shell from "@/components/hackathon/elemental/share/shell.module.css";
import { EL_FONT } from "@/components/hackathon/poster/elemental/brand";
import {
  GUEST_LIMITS,
  GUEST_TYPES,
  GUEST_TYPE_LABELS,
  type GuestField,
} from "@/lib/hackathon/elemental/demo-day-guests";

import { demoDayFacts, GUEST_COPY } from "./copy";
import { CalendarLinks, MapLink } from "./VenueLinks";

const INITIAL: GuestFormState = { status: "idle" };
const LABEL_STYLE = { fontFamily: EL_FONT.body, fontSize: 16, lineHeight: "26px" } as const;

/** Thai first, English beside it in the quieter colour. */
function Bi({ th, en }: { th: string; en: string }) {
  return (
    <>
      {th} <span style={{ color: v.secondary }}>· {en}</span>
    </>
  );
}

function FieldError({ id, children }: { id: string; children?: string }) {
  if (!children) return null;
  return (
    <p id={id} role="alert" className="mt-1.5" style={{ fontFamily: EL_FONT.body, fontSize: 14, lineHeight: "22px", color: v.error }}>
      {children}
    </p>
  );
}

function Fact({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[5.5rem_1fr] gap-3 border-t py-3" style={{ borderColor: v.rule }}>
      <dt style={{ fontFamily: EL_FONT.body, fontSize: 14, lineHeight: "22px", color: v.secondary }}>{label}</dt>
      <dd style={{ fontFamily: EL_FONT.body, fontSize: 16, lineHeight: "26px" }}>{children}</dd>
    </div>
  );
}

/** What the guest sees after sending: when and where, the map and calendar links. */
function Confirmation({ name, heads }: { name: string; heads: number }) {
  const f = demoDayFacts();
  const section = useRef<HTMLElement>(null);
  // The form is gone and the page may be scrolled to its bottom: bring the guest to the top of the answer.
  useEffect(() => {
    section.current?.focus();
    section.current?.scrollIntoView({ block: "start" });
  }, []);
  return (
    <section ref={section} tabIndex={-1} aria-labelledby="done-title" className="outline-none">
      <H2 id="done-title">{GUEST_COPY.doneTitle}</H2>
      <Body secondary className="mt-2">
        {GUEST_COPY.doneTitleEn}
      </Body>
      <Body className="mt-6">
        {name ? `${name}${heads > 1 ? ` และผู้ที่มาด้วยอีก ${heads - 1} คน` : ""}` : null}
      </Body>
      <dl className="mt-6" style={{ borderBottom: `1px solid ${"var(--el-rule)"}` }}>
        <Fact label={<Bi {...GUEST_COPY.dateLabel} />}>
          {f.dateTh}
          <br />
          <span style={{ color: v.secondary }}>{f.dateEn}</span>
        </Fact>
        <Fact label={<Bi {...GUEST_COPY.timeLabel} />}>{f.timeTh}</Fact>
        <Fact label={<Bi {...GUEST_COPY.placeLabel} />}>
          {f.room} {f.buildingTh}
          <br />
          <span style={{ color: v.secondary }}>{f.buildingEn}</span>
          <br />
          <MapLink />
        </Fact>
      </dl>
      <div className="mt-4">
        <CalendarLinks />
      </div>
      <Body className="mt-6">{GUEST_COPY.doneNote}</Body>
      <Body secondary className="mt-1">
        {GUEST_COPY.doneNoteEn}
      </Body>
    </section>
  );
}

/** The sign-up form. Every rule is checked again on the server (actions.ts). */
export function GuestForm() {
  const [state, action, pending] = useActionState(submitGuestSignup, INITIAL);
  const [companionIds, setCompanionIds] = useState<number[]>([]);
  const [nextId, setNextId] = useState(1);
  const errors: Partial<Record<GuestField, string>> = state.status === "error" ? (state.errors ?? {}) : {};
  const canAdd = companionIds.length < GUEST_LIMITS.companions.max;

  if (state.status === "sent") return <Confirmation name={state.name} heads={state.heads} />;

  return (
    <form
      // onSubmit instead of action={...}: a form action resets every field when it returns, and a
      // validation error should keep what the guest wrote.
      // action= keeps the form a POST through the server action even if the page has not hydrated,
      // so a slow phone never turns it into a GET with the guest's details in the address bar.
      action={action}
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => action(data));
      }}
      className="space-y-6"
      noValidate
    >
      {/* Honeypot: people never see or fill this; a bot does. */}
      <div aria-hidden="true" style={{ position: "absolute", left: "-10000px", width: 1, height: 1, overflow: "hidden" }}>
        <label>
          Website
          <input type="text" name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      <TextInput
        id="name"
        name="name"
        label={<Bi {...GUEST_COPY.name} />}
        autoComplete="name"
        maxLength={GUEST_LIMITS.name.max}
        error={errors.name}
        required
      />
      <TextInput
        id="organisation"
        name="organisation"
        label={<Bi {...GUEST_COPY.organisation} />}
        hint={<Bi {...GUEST_COPY.organisationHint} />}
        autoComplete="organization"
        maxLength={GUEST_LIMITS.organisation.max}
        error={errors.organisation}
      />

      <fieldset>
        <legend className="mb-2" style={LABEL_STYLE}>
          <Bi {...GUEST_COPY.guestType} />
        </legend>
        <div className="grid grid-cols-1 gap-2">
          {GUEST_TYPES.map((type) => (
            <label
              key={type}
              className="flex min-h-[52px] cursor-pointer items-center gap-3 rounded-[2px] px-4 py-2 has-[:checked]:shadow-[inset_0_0_0_2px_var(--el-focus)]"
              style={{ boxShadow: "inset 0 0 0 1px var(--el-input-border)", fontFamily: EL_FONT.body, fontSize: 16, lineHeight: "24px" }}
            >
              <input
                type="radio"
                name="guestType"
                value={type}
                required
                className="h-4 w-4 shrink-0 accent-[var(--el-action)]"
                aria-invalid={errors.guestType ? true : undefined}
                aria-describedby={errors.guestType ? "guestType-error" : undefined}
              />
              <span>
                <Bi {...GUEST_TYPE_LABELS[type]} />
              </span>
            </label>
          ))}
        </div>
        <FieldError id="guestType-error">{errors.guestType}</FieldError>
      </fieldset>

      <fieldset className="space-y-4">
        <legend className="mb-2" style={LABEL_STYLE}>
          <Bi {...GUEST_COPY.contactHead} />
        </legend>
        <TextInput
          id="email"
          name="email"
          type="email"
          inputMode="email"
          label={<Bi {...GUEST_COPY.email} />}
          autoComplete="email"
          maxLength={GUEST_LIMITS.email.max}
        />
        <TextInput
          id="phone"
          name="phone"
          type="tel"
          inputMode="tel"
          label={<Bi {...GUEST_COPY.phone} />}
          autoComplete="tel"
          maxLength={GUEST_LIMITS.phone.max + 6}
        />
        <FieldError id="contact-error">{errors.contact}</FieldError>
      </fieldset>

      <fieldset className="space-y-4 border-t pt-6" style={{ borderColor: v.rule }}>
        <legend style={{ fontFamily: EL_FONT.body, fontWeight: 600, fontSize: 18, lineHeight: "28px" }}>
          <Bi {...GUEST_COPY.companionsHead} />
        </legend>
        <Fine>
          <Bi {...GUEST_COPY.companionsHint} />
        </Fine>
        {companionIds.map((id, i) => (
          <div key={id} className="flex items-end gap-3">
            <TextInput
              id={`companion-${id}`}
              name="companion"
              label={<Bi th={`${i + 1}. ${GUEST_COPY.companion.th}`} en={GUEST_COPY.companion.en} />}
              maxLength={GUEST_LIMITS.name.max}
              className="min-w-0 flex-1"
            />
            <button
              type="button"
              onClick={() => setCompanionIds((ids) => ids.filter((x) => x !== id))}
              aria-label={`${GUEST_COPY.removeCompanion.th} ${GUEST_COPY.companion.th} ${i + 1} · ${GUEST_COPY.removeCompanion.en} person ${i + 1}`}
              className="min-h-[52px] shrink-0 px-2 underline underline-offset-4"
              style={{ fontFamily: EL_FONT.body, fontSize: 14 }}
            >
              {GUEST_COPY.removeCompanion.th} · {GUEST_COPY.removeCompanion.en}
            </button>
          </div>
        ))}
        <FieldError id="companions-error">{errors.companions}</FieldError>
        {canAdd && (
          <SecondaryButton
            onClick={() => {
              setCompanionIds((ids) => [...ids, nextId]);
              setNextId((n) => n + 1);
            }}
          >
            <Bi {...GUEST_COPY.addCompanion} />
          </SecondaryButton>
        )}
      </fieldset>

      <div className="border-t pt-6" style={{ borderColor: v.rule }}>
        <label className="flex cursor-pointer items-start gap-3" style={LABEL_STYLE}>
          <input type="checkbox" name="photoOk" value="on" className="mt-1.5 h-5 w-5 shrink-0 accent-[var(--el-action)]" aria-describedby="photo-hint" />
          <span>
            <Bi {...GUEST_COPY.photo} />
          </span>
        </label>
        <Fine id="photo-hint" className="mt-1.5 pl-8">
          <Bi {...GUEST_COPY.photoHint} />
        </Fine>
      </div>

      <div>
        <label htmlFor="wish" className="mb-2 block" style={LABEL_STYLE}>
          <Bi {...GUEST_COPY.wish} />
        </label>
        <textarea
          id="wish"
          name="wish"
          rows={3}
          maxLength={GUEST_LIMITS.wish.max}
          aria-invalid={errors.wish ? true : undefined}
          aria-describedby={errors.wish ? "wish-error" : "wish-hint"}
          className={`${shell.input} block min-h-[104px] w-full rounded-[2px] px-4 py-3`}
          style={{ fontFamily: EL_FONT.body, fontSize: 16, lineHeight: "24px" }}
        />
        {errors.wish ? (
          <FieldError id="wish-error">{errors.wish}</FieldError>
        ) : (
          <Fine id="wish-hint" className="mt-1.5">
            <Bi {...GUEST_COPY.wishHint} />
          </Fine>
        )}
      </div>

      <Fine>
        <Bi th={GUEST_COPY.privacy} en={GUEST_COPY.privacyEn} />
      </Fine>

      {state.status === "error" && (
        <p role="alert" style={{ fontFamily: EL_FONT.body, fontSize: 16, lineHeight: "26px", color: v.error }}>
          {state.message}
        </p>
      )}

      <PrimaryButton type="submit" full disabled={pending}>
        {pending ? GUEST_COPY.sending : <Bi th={GUEST_COPY.submit} en={GUEST_COPY.submitEn} />}
      </PrimaryButton>
    </form>
  );
}
