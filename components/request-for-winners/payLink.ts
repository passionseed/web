"use client";

/**
 * The pay link of the sign-up made in this browser, so someone who leaves to
 * pay later gets back to their QR in one tap. Kept only on their own device.
 */
const KEY = "rfw-pay-url";
const PATH = /^\/request-for-winners\/pay\/[A-Za-z0-9_-]{20,64}$/;

export function savePayUrl(url: string) {
  try {
    if (PATH.test(url)) localStorage.setItem(KEY, url);
  } catch {
    // Private mode: they can still pay from the page that opens next.
  }
}

export function savedPayUrl(): string | null {
  try {
    const url = localStorage.getItem(KEY);
    return url && PATH.test(url) ? url : null;
  } catch {
    return null;
  }
}

/** Drop the saved link, if it is this one: a mistyped link must not lose the real one. */
export function forgetPayUrl(url: string) {
  try {
    if (localStorage.getItem(KEY) === url) localStorage.removeItem(KEY);
  } catch {
    // Nothing to forget.
  }
}
