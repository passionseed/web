"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { ChevronDown, Loader2 } from "lucide-react";

import { createClient } from "@/utils/supabase/client";
import { authErrorKind } from "@/lib/auth/authErrorKind";
import { goTo } from "@/lib/auth/goTo";
import { LOGIN_COPY } from "@/lib/auth/loginCopy";
import { loginPath, withNext } from "@/lib/auth/loginPath";
import form from "@/components/site/tool.module.css";
import styles from "@/components/auth/login.module.css";

const COPY = LOGIN_COPY.email;

/**
 * For accounts made with an email and password. Opens in place under the
 * provider buttons; there is no sign-up here. Signs in from the browser, not
 * our server, so Supabase's rate limit counts each person on their own.
 */
export function EmailSignIn({
  next,
  busy,
  onPendingChange,
}: {
  next: string;
  /** Another way in is already under way. */
  busy: boolean;
  onPendingChange: (pending: boolean) => void;
}) {
  const id = useId();
  const emailRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  function toggle() {
    setOpen(!open);
    // After the region stops being inert.
    if (!open) requestAnimationFrame(() => emailRef.current?.focus({ preventScroll: true }));
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy || pending) return;
    setPending(true);
    onPendingChange(true);
    setError("");
    const failure = await createClient()
      .auth.signInWithPassword({ email: email.trim(), password })
      .then((result) => result.error, (thrown: unknown) => thrown ?? new Error("sign-in failed"));
    if (!failure) {
      // /login sends a signed-in person on, with the same rule for everyone.
      goTo(loginPath(next));
      return;
    }
    const kind = authErrorKind(failure);
    // One line for every refusal, so it never says whether the email exists.
    setError(kind === "refused" ? COPY.wrong : COPY[kind]);
    setPending(false);
    onPendingChange(false);
  }

  return (
    <div>
      <button
        type="button"
        className={styles.emailToggle}
        aria-expanded={open}
        aria-controls={`${id}-form`}
        onClick={toggle}
        disabled={busy || pending}
      >
        {COPY.open}
        <ChevronDown aria-hidden="true" />
      </button>
      <div id={`${id}-form`} className={styles.emailPanel} data-open={open} inert={!open}>
        <form onSubmit={submit} className={styles.emailForm}>
          <div>
            <label htmlFor={`${id}-email`} className={form.label}>{COPY.email}</label>
            <input
              ref={emailRef}
              id={`${id}-email`}
              type="email"
              name="email"
              autoComplete="username"
              inputMode="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={form.input}
            />
          </div>
          <div>
            <label htmlFor={`${id}-password`} className={form.label}>{COPY.password}</label>
            <input
              id={`${id}-password`}
              type="password"
              name="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={form.input}
            />
          </div>
          {error && <p className={form.error} role="alert">{error}</p>}
          <button type="submit" className="site-button-ghost w-full" disabled={busy || pending}>
            {pending && <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />}
            {pending ? COPY.pending : COPY.submit}
          </button>
          <Link href={withNext("/forgot-password", next)} className={styles.help}>{COPY.forgot}</Link>
        </form>
      </div>
    </div>
  );
}
