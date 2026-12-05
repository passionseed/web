/**
 * Which way to put the island on the home screen, from the browser it is open
 * in. Pure, so it is unit-testable.
 *
 * - "installed": already running from the home screen; never nudge.
 * - "prompt": Chrome (or another browser) handed us its install prompt.
 * - "android": Android without the prompt (missed, or a browser without it): the browser menu.
 * - "ios": Safari or another iOS browser: Share, then Add to Home Screen.
 * - "in_app": inside an app's own browser (Discord, Instagram, LINE, Facebook,
 *   an Android webview), which cannot install: open it in Safari or Chrome.
 * - "none": a desktop browser without a prompt; nothing to offer.
 */
export type InstallWay = "installed" | "prompt" | "android" | "ios" | "in_app" | "none";

const IN_APP = /Discord|Instagram|FBAN|FBAV|FB_IAB|Line\/|MicroMessenger|TikTok|musical_ly|; wv\)/i;
const IOS = /iPhone|iPad|iPod/i;
const ANDROID = /Android/i;

export interface InstallEnv {
  userAgent: string;
  /** display-mode: standalone matches, or iOS navigator.standalone. */
  standalone: boolean;
  /** A beforeinstallprompt event is waiting. */
  canPrompt: boolean;
  /** iPadOS reports a Mac user agent; touch points tell them apart. */
  maxTouchPoints?: number;
}

/** An app's own browser, which cannot install: open the island in Safari or Chrome first. */
export function inAppBrowser(userAgent: string): boolean {
  return IN_APP.test(userAgent);
}

export function installWay({ userAgent, standalone, canPrompt, maxTouchPoints = 0 }: InstallEnv): InstallWay {
  if (standalone) return "installed";
  if (inAppBrowser(userAgent)) return "in_app";
  if (canPrompt) return "prompt";
  const ipadOs = /Macintosh/.test(userAgent) && maxTouchPoints > 1;
  if (IOS.test(userAgent) || ipadOs) return "ios";
  if (ANDROID.test(userAgent)) return "android";
  return "none";
}
