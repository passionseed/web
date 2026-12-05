/**
 * Vercel Analytics `beforeSend`: strip credentials from every URL before it
 * leaves the browser (https://vercel.com/docs/analytics/redacting-sensitive-data,
 * security review of #451). Several pages carry their credential in the
 * path: the Elemental pay link (/hackathon/join/<token>/…), a parent's
 * emailed link, SHIFT join links. Those segments become "[token]", their
 * query values are dropped, and anywhere else a query value that names or
 * looks like a secret is dropped too. The fragment always goes: Supabase
 * puts access tokens there on some sign-in links.
 */

/** Paths whose next segment is a credential. "demo" is the made-up preview, not a token. */
const TOKEN_ROUTES: readonly (readonly string[])[] = [
  ["hackathon", "join"],
  ["hackathon", "elemental", "parent"],
  ["hackathon", "elemental", "teacher"],
  ["hackathon", "register", "link"],
  ["hackathon", "register", "invite"],
  ["hackathon-old", "register", "link"],
  ["hackathon-old", "register", "invite"],
  ["shift", "join"],
  ["shift", "parent"],
  ["shift", "seedstack", "parent"],
  ["shift", "island", "parent"],
  ["whiteboard", "join"],
  ["pay"],
  ["feedback"],
  ["plan"],
  ["qr", "plan"],
];

const NOT_A_TOKEN = new Set(["demo"]);
const SENSITIVE_PARAM = /token|code|secret|key|sig|signature|password|otp|invite|email|auth/i;
export const REDACTED = "redacted";
export const TOKEN_SEGMENT = "[token]";

/** Long hex (pay tokens, hashes) or long base64url: never a page slug. */
function looksLikeCredential(value: string): boolean {
  return /^[0-9a-f]{32,}$/i.test(value) || /^[A-Za-z0-9_-]{40,}$/.test(value);
}

function redactPath(segments: string[]): { segments: string[]; tokenRoute: boolean } {
  // segments[0] is "" (the path starts with "/").
  const out = [...segments];
  let tokenRoute = false;
  for (const route of TOKEN_ROUTES) {
    const at = route.length + 1;
    const hit = route.every((part, i) => out[i + 1] === part) && out[at] && !NOT_A_TOKEN.has(out[at]);
    if (hit) {
      out[at] = TOKEN_SEGMENT;
      tokenRoute = true;
    }
  }
  return { segments: out.map((s) => (looksLikeCredential(s) ? TOKEN_SEGMENT : s)), tokenRoute };
}

export function redactUrl(raw: string): string {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    // Not a URL we can read: send nothing that might hold a secret.
    return raw.split(/[?#]/)[0];
  }
  url.hash = "";
  const { segments, tokenRoute } = redactPath(url.pathname.split("/"));
  url.pathname = segments.join("/");
  for (const [name, value] of [...url.searchParams.entries()]) {
    if (tokenRoute || SENSITIVE_PARAM.test(name) || looksLikeCredential(value)) url.searchParams.set(name, REDACTED);
  }
  return url.toString();
}

export function redactAnalyticsEvent<E extends { url: string }>(event: E): E {
  return { ...event, url: redactUrl(event.url) };
}
