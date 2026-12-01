"use client";

import { Analytics } from "@vercel/analytics/next";

import { redactAnalyticsEvent } from "@/lib/analytics/redact";

/** Vercel Analytics with token paths and secret query values stripped (lib/analytics/redact.ts). */
export function RedactedAnalytics() {
  return <Analytics beforeSend={redactAnalyticsEvent} />;
}
