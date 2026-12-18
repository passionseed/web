"use client";

import { startTransition, useActionState, useEffect, useRef, type InputHTMLAttributes, type ReactNode } from "react";

import { submitGalleryContact, type ContactFormState } from "@/app/hackathon/elemental/gallery/actions";
import { EL_FONT } from "@/components/hackathon/poster/elemental/brand";
import { CONTACT_ANCHOR, CONTACT_LIMITS, type ContactField } from "@/lib/hackathon/elemental/gallery-contact";

/** The gallery's Trirong heading (GalleryShell's `display`, kept local in this client file). */
const display = { fontFamily: EL_FONT.display, fontWeight: 300 } as const;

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

/** A field on the site's ink: a raised fill, a hairline ring, amber when focused, orange when wrong. */
const FIELD =
  "block w-full rounded-[6px] bg-[#1a1b19] px-4 text-base text-[#f3efe6] caret-[#ffd57a] shadow-[inset_0_0_0_1px_rgba(242,234,217,0.24)] placeholder:text-[rgba(243,239,230,0.55)] focus:outline-none focus-visible:shadow-[inset_0_0_0_2px_#ffd57a] aria-[invalid=true]:shadow-[inset_0_0_0_2px_#ec6424]";
const LABEL = "mb-2 block text-base leading-[26px]";

/** Thai first, English beside it in the quieter colour. */
function Bi({ th, en }: { th: string; en: string }) {
  return (
    <>
      {th} <span style={{ color: "rgba(243,239,230,0.55)" }}>· {en}</span>
    </>
  );
}

function FieldError({ id, children }: { id: string; children: ReactNode }) {
  return (
    <p id={id} role="alert" className="mt-1.5 text-sm leading-[22px]" style={{ color: "#ec6424" }}>
      {children}
    </p>
  );
}

/** A labelled one-line input, with its error under it. */
function TextInput({
  id,
  label,
  error,
  ...rest
}: Omit<InputHTMLAttributes<HTMLInputElement>, "id"> & { id: string; label: ReactNode; error?: string }) {
  return (
    <div>
      <label htmlFor={id} className={LABEL}>
        {label}
      </label>
      <input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        className={`${FIELD} h-[52px]`}
        {...rest}
      />
      {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
    </div>
  );
}

function Sent() {
  const box = useRef<HTMLDivElement>(null);
  // The form is gone: bring the visitor to the answer.
  useEffect(() => box.current?.focus(), []);
  return (
    <div ref={box} tabIndex={-1} role="status" className="scroll-mt-20 outline-none">
      <h2 className="text-3xl italic sm:text-4xl" style={display}>{COPY.doneTitle}</h2>
      <p className="mt-3 text-[17px] leading-relaxed">{COPY.done}</p>
      <p className="mt-1 text-[15px]" style={{ color: "rgba(243,239,230,0.55)" }}>{COPY.doneEn}</p>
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
      className="scroll-mt-20 border-t pt-10"
      style={{ borderColor: "rgba(243,239,230,0.18)" }}
    >
      <div className="max-w-xl">
        {state.status === "sent" ? (
          <Sent />
        ) : (
          <>
            <h2 className="text-3xl italic sm:text-4xl" style={display}>{COPY.title}</h2>
            <p className="mt-3 text-[17px] leading-relaxed">{COPY.intro}</p>
            <p className="mt-1 text-[15px]" style={{ color: "rgba(243,239,230,0.55)" }}>{COPY.introEn}</p>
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
                <legend className="mb-3 text-base leading-[26px]">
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
                <label htmlFor="contact-message" className={LABEL}>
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
                  className={`${FIELD} min-h-[128px] py-3 leading-6`}
                />
                {errors.message && <FieldError id="contact-message-error">{errors.message}</FieldError>}
              </div>

              <p className="text-sm leading-[22px]">
                <Bi {...COPY.privacy} />
              </p>

              {state.status === "error" && (
                <p role="alert" className="text-base leading-[26px]" style={{ color: "#ec6424" }}>
                  {state.message}
                </p>
              )}
              <button type="submit" disabled={pending} className="inline-flex min-h-12 items-center justify-center bg-[#ffd57a] px-6 text-[17px] font-semibold text-[#0c0d0c] transition-colors duration-150 [@media(hover:hover)]:hover:bg-[#f99a3a] active:bg-[#f99a3a] disabled:opacity-60">
                {pending ? COPY.sending : `${COPY.submit.th} · ${COPY.submit.en}`}
              </button>
            </form>
          </>
        )}
      </div>
    </section>
  );
}
