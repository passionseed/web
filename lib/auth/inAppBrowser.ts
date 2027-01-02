export type InAppBrowser = "line" | "instagram" | "messenger" | "facebook";
export type Phone = "android" | "ios";

/** Anything that doesn't say it is an Apple device gets the Android words. */
export function phoneKind(userAgent: string | null | undefined): Phone {
  return /\b(?:iPhone|iPad|iPod)\b/.test(userAgent ?? "") ? "ios" : "android";
}

/**
 * The chat or social app whose built-in browser is asking, or null for a real
 * browser. Google refuses to sign people in inside these. Messenger is checked
 * before Facebook because it carries Facebook's tags too.
 */
export function inAppBrowser(userAgent: string | null | undefined): InAppBrowser | null {
  const ua = userAgent ?? "";
  if (/\bLine\/\d/.test(ua)) return "line";
  if (/\bInstagram\b/.test(ua)) return "instagram";
  if (/\bFB_IAB\/(?:Orca|MESSENGER)|\bFBAN\/Messenger/i.test(ua)) return "messenger";
  if (/\b(?:FBAN|FBAV|FB_IAB)\//.test(ua)) return "facebook";
  return null;
}
