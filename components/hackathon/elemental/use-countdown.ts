"use client";

import { useSyncExternalStore } from "react";

import { registrationCountdownTh } from "./countdown";

/**
 * The live "เหลืออีก N วัน" line. The server has no idea what day it is for
 * the reader, so it renders null (the date line alone) and the browser fills
 * the count in after hydration, then refreshes it each minute. Using the
 * server snapshot during hydration keeps the first client render identical
 * to the server's, so there is no hydration mismatch.
 */

const MINUTE_MS = 60_000;

function subscribe(onChange: () => void): () => void {
  const timer = window.setInterval(onChange, MINUTE_MS);
  return () => window.clearInterval(timer);
}

const clientSnapshot = () => registrationCountdownTh(new Date());
const serverSnapshot = () => null;

export function useRegistrationCountdown(): string | null {
  return useSyncExternalStore(subscribe, clientSnapshot, serverSnapshot);
}
