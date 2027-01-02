"use client";

import { toast } from "sonner";

import { createClient } from "@/utils/supabase/client";

import { CONSENT_COPY } from "./copy";
import { CONSENT_REQUIRED, isConsentFeature, type ConsentFeature, type ConsentNeeds } from "./features";

/**
 * The browser side of requireFeatureConsent: when the server answers
 * "consent_required", show the ask over the page, then repeat the same call.
 * The page is never left, so what the person typed stays where it is.
 */
type Presenter = (feature: ConsentFeature, needs: ConsentNeeds) => Promise<boolean>;

let presenter: Presenter | null = null;
let asking: Promise<boolean> | null = null;
/**
 * The signed-in person this page already knows needs nothing, so the next
 * write doesn't ask the server again. By id, because a shared phone can change
 * accounts without a reload.
 */
let clearedUserId: string | null = null;

async function currentUserId(): Promise<string | null> {
  const { data } = await createClient().auth.getSession();
  return data.session?.user.id ?? null;
}

/** ConsentHost (in the root layout) registers itself here. */
export function setConsentPresenter(next: Presenter | null): void {
  presenter = next;
}

/** What is still missing, or null when that can't be known (signed out, offline, or the check is down). */
async function readNeeds(): Promise<ConsentNeeds | null> {
  try {
    const response = await fetch("/api/consent", { cache: "no-store" });
    if (!response.ok) return null;
    return ((await response.json()) as { needs: ConsentNeeds }).needs;
  } catch {
    return null;
  }
}

async function ask(feature: ConsentFeature, known?: ConsentNeeds): Promise<boolean> {
  const needs = known ?? (await readNeeds());
  if (!needs) return false;
  if (!needs.birthDate && !needs.guardian) return true;
  return presenter ? presenter(feature, needs) : false;
}

/** Shows the ask once, however many calls need it. True when the person answered, false for "later". */
export function askForConsent(feature: ConsentFeature, known?: ConsentNeeds): Promise<boolean> {
  asking ??= ask(feature, known).finally(() => {
    asking = null;
  });
  return asking;
}

/** The feature a refusal names, or null when `value` is anything else. */
function refusedFeature(value: unknown): ConsentFeature | null {
  if (!value || typeof value !== "object") return null;
  const { code, feature } = value as { code?: unknown; feature?: unknown };
  return code === CONSENT_REQUIRED && isConsentFeature(feature) ? feature : null;
}

/**
 * fetch() for a route that uses requireFeatureConsent. The body must be one
 * that can be sent twice (a string or FormData, not a stream). After "later"
 * it returns the 403, whose `error` tells the person nothing was sent.
 */
export async function fetchWithConsent(input: string | URL, init?: RequestInit): Promise<Response> {
  const response = await fetch(input, init);
  if (response.status !== 403) return response;
  const feature = refusedFeature(await response.clone().json().catch(() => null));
  if (!feature || !(await askForConsent(feature))) return response;
  return fetch(input, init);
}

/** The same for a server action that returns `consent.refusal`. */
export async function withConsent<T>(action: () => Promise<T>): Promise<T> {
  const result = await action();
  const feature = refusedFeature(result);
  return feature && (await askForConsent(feature)) ? action() : result;
}

/** The person chose "later" (or the check is down), so nothing was written. The message can be shown as it is. */
export class ConsentDeclinedError extends Error {
  constructor(message: string = CONSENT_COPY.refused.consent_required) {
    super(message);
    this.name = "ConsentDeclinedError";
  }
}

/**
 * For a handler that is about to write: ask first, and stop quietly on
 * "later". Use it where the server can't answer with a refusal that
 * fetchWithConsent or withConsent could act on.
 */
export async function consentGiven(feature: ConsentFeature): Promise<boolean> {
  try {
    await requireConsentInBrowser(feature);
    return true;
  } catch (declined) {
    toast((declined as Error).message);
    return false;
  }
}

/**
 * For code that still writes from the browser straight to the database, where
 * no server of ours can refuse: ask first, and throw on "later". This guards
 * the page, not the table; docs/features/consent.md lists what needs RLS.
 */
export async function requireConsentInBrowser(feature: ConsentFeature): Promise<void> {
  const userId = await currentUserId();
  // Signed out: the write itself says so.
  if (!userId || userId === clearedUserId) return;
  const needs = await readNeeds();
  if (!needs) throw new ConsentDeclinedError(CONSENT_COPY.refused.consent_unavailable);
  if (!(await askForConsent(feature, needs))) throw new ConsentDeclinedError();
  clearedUserId = userId;
}
