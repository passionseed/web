"use client";

import {
  RFW_EVENT_TYPE,
  appFromUserAgent,
  refHost,
  rfwTouchSchema,
  touchFromSearch,
  type RfwAttribution,
  type RfwStep,
  type RfwTouch,
} from "@/lib/shift/rfwFunnel";

/**
 * Browser side of the Request for Winners funnel (lib/shift/rfwFunnel.ts).
 * A random id kept in this browser follows one visitor from the first page to
 * the form without knowing who they are. Never put a name, contact or answer
 * in an event.
 */

const SID_KEY = "rfw-sid";
const FIRST_KEY = "rfw-first-touch";
const LAST_KEY = "rfw-last-touch";

function browserId(): string | null {
  try {
    let sid = localStorage.getItem(SID_KEY);
    if (!sid) {
      sid = crypto.randomUUID();
      localStorage.setItem(SID_KEY, sid);
    }
    return sid;
  } catch {
    return null;
  }
}

function read(storage: Storage, key: string): RfwTouch | undefined {
  try {
    const raw = storage.getItem(key);
    if (!raw) return undefined;
    const parsed = rfwTouchSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : undefined;
  } catch {
    return undefined;
  }
}

function write(storage: Storage, key: string, touch: RfwTouch) {
  try {
    storage.setItem(key, JSON.stringify(touch));
  } catch {
    // Private mode: attribution is best effort.
  }
}

/** This page load's touch: UTM tags, referring site, in-app browser and landing path. */
function currentTouch(): RfwTouch {
  const { search, pathname, hostname } = window.location;
  return rfwTouchSchema.parse({
    ...touchFromSearch(search),
    ref: refHost(document.referrer, hostname),
    app: appFromUserAgent(navigator.userAgent),
    landing: pathname,
    at: new Date().toISOString(),
  });
}

let captured: { first?: RfwTouch; last?: RfwTouch } | null = null;

/**
 * Save where this visit came from, once per page load. The first touch stays
 * in localStorage for good; the latest one with a tag or an outside referrer
 * replaces the last touch for this tab. Plain internal moves change nothing.
 */
export function captureRfwTouch(): { first?: RfwTouch; last?: RfwTouch } {
  if (captured) return captured;
  const now = currentTouch();
  const tagged = Boolean(now.source || now.ref);
  let first = read(localStorage, FIRST_KEY);
  if (!first) {
    first = now;
    write(localStorage, FIRST_KEY, now);
  }
  let last = read(sessionStorage, LAST_KEY);
  if (tagged || !last) {
    last = now;
    write(sessionStorage, LAST_KEY, now);
  }
  captured = { first, last };
  return captured;
}

/** What a sign-up saves next to the answers. */
export function getRfwAttribution(): RfwAttribution {
  if (typeof window === "undefined") return {};
  try {
    return captureRfwTouch();
  } catch {
    return {};
  }
}

/** The latest utm_source, for tagging links we hand out (the parent share). */
export function currentRfwSource(): string | undefined {
  return getRfwAttribution().last?.source;
}

/** Steps already sent from this page load, so re-renders don't count twice. */
const sent = new Set<string>();

export function trackRfw(step: RfwStep, detail?: string, { once = true } = {}) {
  if (typeof window === "undefined") return;
  // Local dev talks to the production database: keep test clicks out.
  if (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1") return;
  const key = `${step}:${detail ?? ""}`;
  if (once && sent.has(key)) return;
  sent.add(key);
  const sid = browserId();
  if (!sid) return;
  const { first, last } = getRfwAttribution();
  const body = JSON.stringify({
    event_type: RFW_EVENT_TYPE,
    // A pay link's token never goes into analytics.
    page_path: window.location.pathname.startsWith("/request-for-winners/pay/")
      ? "/request-for-winners/pay/[token]"
      : window.location.pathname,
    event_data: {
      sid,
      step,
      detail,
      source: last?.source,
      medium: last?.medium,
      campaign: last?.campaign,
      content: last?.content,
      ref: last?.ref,
      app: last?.app,
      first_source: first?.source ?? first?.ref,
    },
  });
  void fetch("/api/hackathon/track-event", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
    keepalive: true,
  }).catch(() => {});
}
