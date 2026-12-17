"use client";

import { startTransition, useActionState, useEffect, useRef, type ReactNode } from "react";

import { submitGalleryContact, type ContactFormState } from "@/app/hackathon/elemental/gallery/actions";
import shell from "@/components/hackathon/elemental/share/shell.module.css";
import { Body, Fine, H2, PrimaryButton, surfaceVars, TextInput, v } from "@/components/hackathon/elemental/share/ui";
import { EL_FONT } from "@/components/hackathon/poster/elemental/brand";
import { CONTACT_ANCHOR, CONTACT_LIMITS, type ContactField } from "@/lib/hackathon/elemental/gallery-contact";

const INITIAL: ContactFormState = { status: "idle" };

// [TH-REVIEW] Draft copy: plain, polite Thai for adults, English beside it.
const COPY = {
  title: "อยากคุยกับทีมนี้",
  intro: "เล่าให้เราฟังว่าคุณเป็นใครและอยากคุยเรื่องอะไร ทีมงานจะอ่านก่อน แล้วติดต่อกลับเพื่อช่วยประสานกับทีมให้",
  introEn: "Want to talk to this team? Tell us who you are and why. Our staff read it first, then get back to you to help you connect.",
  name: { th: "ชื่อของคุณ", en: "Your name" },
  organisation: { th: "หน่วยงานหรือบริษัท (ถ้ามี)", en: "Organisation, if any" },
  contactHead: { th: "ติดต่อกลับทางไหนดี ใส่อย่างน้อยหนึ่งอย่าง", en: "How to reach you, at least one" },
  email: { th: "อีเมล", en: "Email" },
  phoneOrLine: { th: "เบอร์โทรหรือ LINE ID", en: "Phone or LINE ID" },
  message: { th: "อยากคุยเรื่องอะไร", en: "What would you like to talk about?" },
  privacy: {
    th: "หลายทีมเป็นนักเรียน เราจึงไม่แสดงช่องทางติดต่อของทีมในหน้านี้ ข้อมูลของคุณเห็นเฉพาะทีมงาน และใช้เพื่อติดต่อกลับเรื่องนี้",
    en: "Many teams are students, so their contacts are not shown here. Only our staff see your details, and we use them to get back to you about this.",
  },
  submit: { th: "ส่งให้ทีมงาน", en: "Send" },
  sending: "กำลังส่ง…",
  doneTitle: "ส่งถึงทีมงานแล้ว",
  done: "ทีมงานจะอ่านข้อความของคุณ แล้วติดต่อกลับทางช่องทางที่ให้ไว้",
  doneEn: "Sent. Our staff will read your message and get back to you.",
} as const;

/** Thai first, English beside it in the quieter colour. */
function Bi({ th, en }: { th: string; en: string }) {
  return (
    <>
      {th} <span style={{ color: v.secondary }}>· {en}</span>
    </>
  );
}

function FieldError({ id, children }: { id: string; children: ReactNode }) {
  return (
    <p id={id} role="alert" className="mt-1.5" style={{ fontFamily: EL_FONT.body, fontSize: 14, lineHeight: "22px", color: v.error }}>
      {children}
    </p>
  );
}

function Sent() {
  const box = useRef<HTMLDivElement>(null);
  // The form is gone: bring the visitor to the answer.
  useEffect(() => box.current?.focus(), []);
  return (
    <div ref={box} tabIndex={-1} role="status" className="scroll-mt-8 outline-none">
      <H2>{COPY.doneTitle}</H2>
      <Body className="mt-3">{COPY.done}</Body>
      <Body secondary className="mt-1">
        {COPY.doneEn}
      </Body>
    </div>
  );
}

/**
 * The form under a gallery project for someone who wants to meet the team. It goes to
 * staff, who make the introduction. Every rule is checked again on the server.
 */
export function ContactTeam({ entryId }: { entryId: string }) {
  const [state, action, pending] = useActionState(submitGalleryContact, INITIAL);
  const errors: Partial<Record<ContactField, string>> = state.status === "error" ? (state.errors ?? {}) : {};

  return (
    <section
      id={CONTACT_ANCHOR}
      className="scroll-mt-8 border-t pt-10"
      style={{ ...surfaceVars("ground"), borderColor: v.rule }}
    >
      <div className="max-w-xl">
        {state.status === "sent" ? (
          <Sent />
        ) : (
          <>
            <H2>{COPY.title}</H2>
            <Body className="mt-3">{COPY.intro}</Body>
            <Body secondary className="mt-1">
              {COPY.introEn}
            </Body>
            <form
              // action= keeps this a POST before the page hydrates; onSubmit keeps what was typed
              // when the server answers with an error (a plain form action resets every field).
              action={action}
              onSubmit={(e) => {
                e.preventDefault();
                const data = new FormData(e.currentTarget);
                startTransition(() => action(data));
              }}
              className="mt-8 space-y-6"
              noValidate
            >
              <input type="hidden" name="entryId" value={entryId} />
              {/* Honeypot: people never see or fill this; a bot does. */}
              <div aria-hidden="true" style={{ position: "absolute", left: "-10000px", width: 1, height: 1, overflow: "hidden" }}>
                <label>
                  Website
                  <input type="text" name="website" tabIndex={-1} autoComplete="off" />
                </label>
              </div>

              <TextInput
                id="contact-name"
                name="name"
                label={<Bi {...COPY.name} />}
                autoComplete="name"
                maxLength={CONTACT_LIMITS.name}
                error={errors.name}
                required
              />
              <TextInput
                id="contact-organisation"
                name="organisation"
                label={<Bi {...COPY.organisation} />}
                autoComplete="organization"
                maxLength={CONTACT_LIMITS.organisation}
                error={errors.organisation}
              />
              <fieldset aria-describedby={errors.contact ? "contact-reach-error" : undefined}>
                <legend className="mb-3" style={{ fontFamily: EL_FONT.body, fontSize: 16, lineHeight: "26px" }}>
                  <Bi {...COPY.contactHead} />
                </legend>
                <div className="grid gap-4 sm:grid-cols-2">
                  <TextInput
                    id="contact-email"
                    name="email"
                    type="email"
                    inputMode="email"
                    label={<Bi {...COPY.email} />}
                    autoComplete="email"
                    maxLength={CONTACT_LIMITS.email}
                  />
                  <TextInput
                    id="contact-phone"
                    name="phoneOrLine"
                    label={<Bi {...COPY.phoneOrLine} />}
                    autoComplete="tel"
                    maxLength={CONTACT_LIMITS.phoneOrLine}
                  />
                </div>
                {errors.contact && <FieldError id="contact-reach-error">{errors.contact}</FieldError>}
              </fieldset>
              <div>
                <label htmlFor="contact-message" className="mb-2 block" style={{ fontFamily: EL_FONT.body, fontSize: 16, lineHeight: "26px" }}>
                  <Bi {...COPY.message} />
                </label>
                <textarea
                  id="contact-message"
                  name="message"
                  rows={4}
                  required
                  maxLength={CONTACT_LIMITS.message}
                  aria-invalid={errors.message ? true : undefined}
                  aria-describedby={errors.message ? "contact-message-error" : undefined}
                  className={`${shell.input} block min-h-[128px] w-full rounded-[2px] px-4 py-3`}
                  style={{ fontFamily: EL_FONT.body, fontSize: 16, lineHeight: "24px" }}
                />
                {errors.message && <FieldError id="contact-message-error">{errors.message}</FieldError>}
              </div>

              <Fine>
                <Bi {...COPY.privacy} />
              </Fine>

              {state.status === "error" && (
                <p role="alert" style={{ fontFamily: EL_FONT.body, fontSize: 16, lineHeight: "26px", color: v.error }}>
                  {state.message}
                </p>
              )}
              <PrimaryButton type="submit" disabled={pending}>
                {pending ? COPY.sending : `${COPY.submit.th} · ${COPY.submit.en}`}
              </PrimaryButton>
            </form>
          </>
        )}
      </div>
    </section>
  );
}
