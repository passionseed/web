"use client";

import { useState, useTransition } from "react";

import { markParentConsentOffline, undoParentConsentOffline } from "@/app/admin/hackathon/before-start/actions";
import { useConfirm } from "@/components/admin/shared/useConfirm";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { OFFLINE_VIA_LABEL } from "@/lib/hackathon/elemental/before-start-admin";
import { OFFLINE_CONSENT_VIA, type OfflineConsentVia } from "@/lib/hackathon/elemental/research";

/**
 * Staff record that a parent's sign-off came by LINE or on paper, for a
 * student whose parent never answered the email. A short note is required;
 * the signed-in staff account is recorded with it. It unlocks the team's
 * hand-in only, never research.
 */
export function MarkOfflineConsent({ memberId, name }: { memberId: string; name: string }) {
  const [open, setOpen] = useState(false);
  const [via, setVia] = useState<OfflineConsentVia | null>(null);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  if (!open) {
    return (
      <Button type="button" variant="outline" size="sm" onClick={() => setOpen(true)}>
        Parent OK&apos;d another way
      </Button>
    );
  }

  const submit = () => {
    if (!via) {
      setError("Pick LINE or paper.");
      return;
    }
    setError(null);
    start(async () => {
      const result = await markParentConsentOffline({ memberId, via, note });
      if (!result.ok) setError(result.error);
      else setOpen(false);
    });
  };

  return (
    <form
      className="max-w-sm space-y-2 rounded-md border p-3"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <p className="text-xs text-muted-foreground">
        {name}&apos;s parent confirmed outside the email link. This unlocks the hand-in only; it is never a yes to
        research. Your account is recorded with it.
      </p>
      <fieldset className="flex gap-4 text-sm">
        <legend className="sr-only">How it came in</legend>
        {OFFLINE_CONSENT_VIA.map((v) => (
          <label key={v} className="flex items-center gap-1.5">
            <input type="radio" name={`via-${memberId}`} value={v} checked={via === v} onChange={() => setVia(v)} />
            {OFFLINE_VIA_LABEL[v]}
          </label>
        ))}
      </fieldset>
      <Textarea
        value={note}
        onChange={(e) => setNote(e.target.value)}
        maxLength={300}
        rows={2}
        required
        minLength={3}
        aria-label="Note"
        placeholder="e.g. Mother confirmed in the LINE OA chat, 2 Dec. No phone numbers or names."
      />
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={pending}>
          {pending ? "Saving…" : "Record"}
        </Button>
        <Button type="button" size="sm" variant="ghost" disabled={pending} onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

export function UndoOfflineConsent({ memberId, name }: { memberId: string; name: string }) {
  const { confirm, confirmDialog } = useConfirm();
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const undo = async () => {
    const ok = await confirm({
      title: `Undo ${name}'s parent sign-off?`,
      description: "Their team can't hand in again until the parent signs on the link or you record it again.",
      confirmLabel: "Undo",
      destructive: true,
    });
    if (!ok) return;
    start(async () => {
      const result = await undoParentConsentOffline(memberId);
      setError(result.ok ? null : result.error);
    });
  };

  return (
    <>
      {confirmDialog}
      <Button type="button" variant="ghost" size="sm" disabled={pending} onClick={undo}>
        {pending ? "Undoing…" : "Undo"}
      </Button>
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </>
  );
}
