"use client";

import { useSyncExternalStore } from "react";

/**
 * What the visitor has typed so far, shared by the two copies of the form
 * (the sheet and the end of the page): start in one, finish in the other,
 * and it is still one sign-up. Lives in memory only, never in storage.
 */
/**
 * The ways in: apply and pay now, leave a number and talk first, or (on /request-for-winners) a
 * contest winner's free sign-up.
 */
export type ApplyWay = "pay" | "talk" | "winner";

export type ApplyDraft = { fullName: string; phone: string; lineId: string };

const EMPTY: ApplyDraft = { fullName: "", phone: "", lineId: "" };
let draft = EMPTY;
const listeners = new Set<() => void>();

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export function useApplyDraft(): [ApplyDraft, (change: Partial<ApplyDraft>) => void] {
  const value = useSyncExternalStore(
    subscribe,
    () => draft,
    () => EMPTY,
  );
  return [value, setDraft];
}

function setDraft(change: Partial<ApplyDraft>) {
  draft = { ...draft, ...change };
  listeners.forEach((listener) => listener());
}

let submission: { id: string | undefined; who: string } | null = null;

/**
 * One id per person applying: a retry or a second tap keeps it, so the row and
 * its pay link stay the same; another name or phone gets its own. So does the
 * other way in, or a person who applied and then asks to talk would be dropped
 * as a repeat.
 */
export function submissionId({ fullName, phone }: ApplyDraft, way: ApplyWay): string | undefined {
  const who = `${way}|${fullName.trim()}|${phone.trim()}`;
  if (submission?.who !== who) {
    let id: string | undefined;
    try {
      id = crypto.randomUUID();
    } catch {
      id = undefined;
    }
    submission = { id, who };
  }
  return submission.id;
}
