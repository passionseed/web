"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";

import { sendParentLink } from "@/app/hackathon/join/[token]/research-actions";

import { ErrorText, fieldClass, fieldStyle, filled, outline, primaryClass } from "./ui";

/** The student types a parent's email; we send the sign-off link there. Also resends. */
export function ParentEmailForm({
  token,
  memberId,
  resend,
  sameAddress,
  quiet,
  demo,
}: {
  token: string;
  memberId: string;
  /** A link was sent already: offer to send again or to another address. */
  resend?: boolean;
  /** One button that sends a new link to the address already saved, no typing: after a withdrawal. */
  sameAddress?: boolean;
  /** An outline button: the hackathon home keeps one bright button, for the step that's next. */
  quiet?: boolean;
  demo?: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(!resend);
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [pending, startTransition] = useTransition();

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="min-h-10 text-sm font-semibold underline underline-offset-4">
        ส่งอีกครั้ง หรือเปลี่ยนอีเมล
      </button>
    );
  }

  function send() {
    if (demo) return;
    setError(null);
    startTransition(async () => {
      const result = await sendParentLink({ token, memberId, parentEmail: sameAddress ? undefined : email });
      if (result.ok) {
        setSent(true);
        router.refresh();
      } else setError(result.error);
    });
  }

  const status = (
    <>
      {sent && <p className="text-sm font-semibold" role="status">ส่งแล้ว บอกผู้ปกครองให้เช็กอีเมล (และกล่องสแปม)</p>}
      {error && <ErrorText>{error}</ErrorText>}
    </>
  );

  if (sameAddress) {
    return (
      <div className="space-y-2">
        <button
          type="button"
          onClick={send}
          disabled={pending || sent}
          aria-busy={pending}
          className={primaryClass}
          style={quiet ? outline : filled}
        >
          {pending && <Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-hidden="true" />}
          ส่งลิงก์ใหม่ให้ผู้ปกครอง
        </button>
        {status}
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="อีเมลผู้ปกครอง"
          aria-label="อีเมลผู้ปกครอง"
          autoComplete="off"
          className={fieldClass}
          style={fieldStyle}
        />
        <button
          type="button"
          onClick={send}
          disabled={pending || email.trim().length < 5}
          aria-busy={pending}
          className={`${primaryClass} shrink-0`}
          style={resend || quiet ? outline : filled}
        >
          {pending && <Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-hidden="true" />}
          ส่งลิงก์ให้ผู้ปกครอง
        </button>
      </div>
      {status}
    </div>
  );
}
