/**
 * The install wall (2026-11-30): on a phone, the island runs from its
 * home-screen icon, so a phone browser gets "install first" instead of the
 * game. Pure, so the rule is unit-testable; the page asks it on the server
 * (lib/shift-island/install-gate.ts) and InstallGate.tsx shows the wall.
 *
 * Who sees it: a ready player on an Android phone (iPhone only once
 * ISLAND_INSTALL_GATE_IOS is on), whose open did not come from the icon
 * (`?src=home`, the manifest's start_url). Never: desktops and tablets,
 * staff and admins, hackathon sign-ups (checked after this, on the server),
 * and a browser that opened `?gate=off` once (staff's escape hatch,
 * remembered). Signed-out visitors never see it: sign-in works in the
 * browser, and the installed Android app shares Chrome's cookies.
 */

import { inAppBrowser } from "./platform";

export { inAppBrowser };

/** The kill switch: false turns the whole wall off (a code constant: no settings row holds it yet). */
export const ISLAND_INSTALL_GATE = true;
/**
 * iPhone joins the wall only after Discord sign-in is tested inside an
 * installed iOS home-screen app (it does not share Safari's storage). Off:
 * iPhones keep the nudge (InstallNudge), no wall.
 */
export const ISLAND_INSTALL_GATE_IOS = false;

/** `?gate=off` lets this browser past the wall for good; `?gate=on` brings it back. */
export const GATE_PARAM = "gate";
/** Read by the server; set by the client with the localStorage flag below. Just "off": no PII. */
export const GATE_OFF_COOKIE = "shift_island_gate";
export const GATE_OFF_KEY = "shift-island:gate";

export type GatePlatform = "android" | "ios";

/** Android browsers that are not Chrome itself (Chrome's UA token appears in most of them). */
const NOT_CHROME = /SamsungBrowser|Firefox|FxiOS|OPR\/|Opera|EdgA|YaBrowser|UCBrowser|MiuiBrowser|HeyTapBrowser|Vivaldi|DuckDuckGo|Brave/i;

/**
 * The phone the wall would be for, from the user agent alone: an Android
 * phone (Android phones say "Mobile"; Android tablets and "desktop site" do
 * not) or an iPhone. iPads (and iPadOS's Mac user agent) are tablets: null.
 */
export function gatePhone(userAgent: string): GatePlatform | null {
  if (/Android/i.test(userAgent)) return /Mobile/i.test(userAgent) ? "android" : null;
  if (/iPhone|iPod/i.test(userAgent)) return "ios";
  return null;
}

/** Chrome on Android, not an app's webview or another browser: its menu has "Install app". */
export function isAndroidChrome(userAgent: string): boolean {
  return /Android/i.test(userAgent) && /Chrome\//.test(userAgent) && !NOT_CHROME.test(userAgent) && !inAppBrowser(userAgent);
}

export interface GateFlags {
  android: boolean;
  ios: boolean;
}

export const GATE_FLAGS: GateFlags = { android: ISLAND_INSTALL_GATE, ios: ISLAND_INSTALL_GATE && ISLAND_INSTALL_GATE_IOS };

export interface GateInput {
  userAgent: string;
  /** The page's `?src=` (any shape). "home" is the icon's own launch. */
  src?: unknown;
  /** The page's `?gate=` (any shape). */
  gate?: unknown;
  /** This browser opened `?gate=off` before (the cookie). */
  gateOff: boolean;
  staff: boolean;
  admin: boolean;
  flags?: GateFlags;
}

/**
 * The wall to show a ready player, or null. The hackathon check is the
 * server's (one database call), made only when this says a wall.
 */
export function installGate({ userAgent, src, gate, gateOff, staff, admin, flags = GATE_FLAGS }: GateInput): GatePlatform | null {
  const phone = gatePhone(userAgent);
  if (!phone || !flags[phone]) return null;
  if (src === "home") return null;
  if (gate === "off") return null;
  if (gateOff && gate !== "on") return null;
  if (staff || admin) return null;
  return phone;
}

/**
 * The same page in Chrome, from an app's browser on Android: an intent URL
 * (Chrome's package), falling back to the plain address where Chrome is not
 * installed. Null for anything but an https address.
 */
export function chromeIntentUrl(href: string): string | null {
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return null;
  }
  if (url.protocol !== "https:") return null;
  const target = `${url.host}${url.pathname}${url.search}`;
  const fallback = encodeURIComponent(url.toString());
  return `intent://${target}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${fallback};end`;
}

/**
 * The address to reload inside the installed app when the wall finds itself
 * there (a link Android opened in the app): the same page marked `src=home`,
 * so the server lets it in and the open counts as from home.
 */
export function homeLaunchUrl(href: string): string {
  const url = new URL(href);
  url.searchParams.set("src", "home");
  url.searchParams.delete(GATE_PARAM);
  return `${url.pathname}${url.search}${url.hash}`;
}
