/**
 * Parsing for CSP violation reports (app/api/csp-report). Keeps URLs to their
 * origin plus a masked path so tokens in links never reach the logs.
 */

const MAX_REPORTS = 5;

export type Violation = { directive: string; blocked: string; page: string };

/** Origin plus path, with any long or id-like segment replaced by ":x". */
export function maskUrl(raw: unknown): string {
  if (typeof raw !== "string" || raw.length === 0) return "-";
  if (!raw.includes(":") || raw.length < 8) return raw.slice(0, 40); // "inline", "eval", "data"
  try {
    const url = new URL(raw);
    const path = url.pathname
      .split("/")
      .map((segment) => (segment.length >= 12 || /\d{4,}/.test(segment) ? ":x" : segment))
      .join("/");
    return `${url.origin}${path}`.slice(0, 160);
  } catch {
    return raw.slice(0, 40);
  }
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : null;
}

/** Accepts both report formats: report-uri ({"csp-report": ...}) and Reporting API (array). */
export function parseViolations(payload: unknown): Violation[] {
  const bodies: Record<string, unknown>[] = [];
  const legacy = asRecord(asRecord(payload)?.["csp-report"]);
  if (legacy) bodies.push(legacy);
  if (Array.isArray(payload)) {
    for (const entry of payload) {
      const body = asRecord(asRecord(entry)?.body);
      if (body) bodies.push(body);
    }
  }

  return bodies.slice(0, MAX_REPORTS).map((body) => ({
    directive: String(
      body["effective-directive"] ?? body.effectiveDirective ?? body["violated-directive"] ?? "-",
    ).slice(0, 40),
    blocked: maskUrl(body["blocked-uri"] ?? body.blockedURL),
    page: maskUrl(body["document-uri"] ?? body.documentURL),
  }));
}

