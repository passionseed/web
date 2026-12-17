import { z } from "zod";

/**
 * The Request for Winners (SHIFT High) journey, from first visit to paid.
 *
 * Pages send one `rfw_funnel` event per step to hackathon_events (through
 * /api/hackathon/track-event), keyed by a random browser id (`sid`), never by
 * a name or contact. Each event carries where the visit came from: the UTM
 * tags, the site that linked here and the app the link was opened in (LINE,
 * Instagram, ...). The sign-up form saves the same attribution on its row in
 * shift_high_interest, and staff mark each row contacted, paid and so on, so
 * the admin page can show the whole funnel by source.
 */

export const RFW_EVENT_TYPE = "rfw_funnel";

/** Pages that send a view, by the `page` key each one uses. */
export const RFW_PAGES = {
  info: "/request-for-winners",
  apply: "/shift/high",
  parent: "/request-for-winners/parent",
  welcome: "/request-for-winners/welcome",
  pay: "/request-for-winners/pay/[token]",
} as const;
export type RfwPage = keyof typeof RFW_PAGES;

/**
 * Steps:
 * - view (detail: the page key): opened a page.
 * - section_view (detail: the section): scrolled a section into view.
 * - cta_click (detail: which button or link).
 * - form_start (detail: which form: quick, high or talk): touched a field.
 * - invalid (detail: field keys that failed, never their values).
 * - submitted / submit_failed (detail: which form).
 * - parent_shared (detail: line or copy): sent the parent page on.
 * - qr_saved: saved the PromptPay QR on the pay page.
 * - slip_sent / slip_failed: uploaded a slip on the pay page.
 */
export const RFW_STEPS = [
  "view",
  "section_view",
  "cta_click",
  "form_start",
  "invalid",
  "submitted",
  "submit_failed",
  "parent_shared",
  "qr_saved",
  "slip_sent",
  "slip_failed",
] as const;
export type RfwStep = (typeof RFW_STEPS)[number];

/**
 * The forms that save to shift_high_interest. `talk` is someone who wants a call before deciding.
 * `winner` is a contest winner's free sign-up on /request-for-winners: nothing to pay.
 */
export const RFW_FORMS = ["quick", "high", "talk", "winner"] as const;
export type RfwForm = (typeof RFW_FORMS)[number];

/** Apps whose in-app browser we can tell from the user agent. */
export const RFW_APPS = ["line", "instagram", "facebook", "messenger", "tiktok", "discord"] as const;
export type RfwApp = (typeof RFW_APPS)[number];

const tag = z
  .string()
  .trim()
  .toLowerCase()
  .max(80)
  .regex(/^[a-z0-9][a-z0-9_.-]*$/);
const host = z
  .string()
  .trim()
  .toLowerCase()
  .max(100)
  .regex(/^[a-z0-9.-]+$/);
const optional = <T extends z.ZodTypeAny>(schema: T) => schema.optional().catch(undefined);

/** Where one visit came from. Every field is optional and dropped when malformed. */
export const rfwTouchSchema = z.object({
  source: optional(tag),
  medium: optional(tag),
  campaign: optional(tag),
  content: optional(tag),
  term: optional(tag),
  /** The site that linked here (document.referrer's host), when it isn't ours. */
  ref: optional(host),
  /** The app whose in-app browser opened the page. */
  app: optional(z.enum(RFW_APPS)),
  /** The path the visit landed on. */
  landing: optional(z.string().max(120).regex(/^\/[a-zA-Z0-9/_-]*$/)),
  /** When this touch happened (ISO). */
  at: optional(z.string().datetime()),
});
export type RfwTouch = z.output<typeof rfwTouchSchema>;

/** What the form sends with a sign-up: the first visit and the latest one. */
export const rfwAttributionSchema = z.object({
  first: optional(rfwTouchSchema),
  last: optional(rfwTouchSchema),
});
export type RfwAttribution = z.output<typeof rfwAttributionSchema>;

const incomingEvent = z.object({
  sid: z.string().uuid(),
  step: z.enum(RFW_STEPS),
  detail: optional(
    z
      .string()
      .max(200)
      .regex(/^[a-zA-Z0-9_:,-]*$/),
  ),
  source: optional(tag),
  medium: optional(tag),
  campaign: optional(tag),
  content: optional(tag),
  ref: optional(host),
  app: optional(z.enum(RFW_APPS)),
  /** First-ever source in this browser, so the admin page can credit the first touch too. */
  first_source: optional(tag),
});

export type RfwEventData = z.output<typeof incomingEvent> & {
  /** The site it was sent to, set by the server from the request (never trusted from the browser). */
  host: string;
};

/**
 * Check an event from the browser before it's stored: a known step, a UUID
 * browser id and short, plain tags. The host comes from the request, so only
 * events really sent to passionseed.org count. Returns null for anything else.
 */
export function cleanRfwEvent(data: unknown, requestHost: string | null): RfwEventData | null {
  const parsed = incomingEvent.safeParse(data);
  if (!parsed.success) return null;
  const clean: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(parsed.data)) if (value !== undefined) clean[key] = value;
  return { ...(clean as z.output<typeof incomingEvent>), host: (requestHost ?? "").toLowerCase().replace(/:\d+$/, "") };
}

/** Click ids that name an ad network when a link has no utm_source. */
const CLICK_IDS: [string, string][] = [
  ["fbclid", "facebook"],
  ["igshid", "instagram"],
  ["ttclid", "tiktok"],
  ["gclid", "google"],
];

/** Read UTM tags from a query string; `src` is the short form our posters use. */
export function touchFromSearch(search: string): Pick<RfwTouch, "source" | "medium" | "campaign" | "content" | "term"> {
  const params = new URLSearchParams(search);
  const pick = (key: string) => {
    const parsed = tag.safeParse(params.get(key) ?? "");
    return parsed.success ? parsed.data : undefined;
  };
  let source = pick("utm_source") ?? pick("src");
  if (!source) source = CLICK_IDS.find(([key]) => params.has(key))?.[1];
  return {
    source,
    medium: pick("utm_medium"),
    campaign: pick("utm_campaign"),
    content: pick("utm_content"),
    term: pick("utm_term"),
  };
}

/** The in-app browser a user agent belongs to, if any. */
export function appFromUserAgent(ua: string): RfwApp | undefined {
  if (/\bLine\//i.test(ua)) return "line";
  if (/Instagram/i.test(ua)) return "instagram";
  if (/FB_IAB|FBAN|FBAV/i.test(ua)) return /Messenger|MESSENGER/.test(ua) ? "messenger" : "facebook";
  if (/musical_ly|BytedanceWebview|TikTok/i.test(ua)) return "tiktok";
  if (/Discord/i.test(ua)) return "discord";
  return undefined;
}

/** The referring site's host without "www.", or undefined when it's our own site or empty. */
export function refHost(referrer: string, ownHost: string): string | undefined {
  try {
    const h = new URL(referrer).hostname.toLowerCase().replace(/^www\./, "");
    const own = ownHost.toLowerCase().replace(/^www\./, "");
    if (!h || h === own) return undefined;
    return host.safeParse(h).success ? h : undefined;
  } catch {
    return undefined;
  }
}

/**
 * One name for where a visit came from, for grouping: the UTM source, else
 * the app it was opened in, else the referring site, else "direct".
 */
export function sourceLabel(touch: Pick<RfwTouch, "source" | "app" | "ref"> | null | undefined): string {
  if (touch?.source) return touch.source;
  if (touch?.app) return `${touch.app} (app)`;
  if (touch?.ref) return touch.ref;
  return "direct";
}

/* ---------------------------- admin summary ---------------------------- */

/** Staff marks on each sign-up, in the order a sign-up moves through them. */
export const RFW_STATUSES = ["new", "contacted", "awaiting_payment", "slip_sent", "paid", "free", "declined"] as const;
export type RfwStatus = (typeof RFW_STATUSES)[number];
export const RFW_STATUS_LABELS: Record<RfwStatus, string> = {
  new: "New",
  contacted: "Contacted",
  awaiting_payment: "QR sent, waiting",
  slip_sent: "Slip sent: check it",
  paid: "Paid",
  free: "Free seat",
  declined: "Declined",
};

export type RfwFunnelRow = { event_data: unknown; created_at: string };

/** A sign-up as the summary needs it: where it came from and where it is now. */
export type RfwSignup = { source: string; status: RfwStatus; form: string | null };

export type RfwStage = { key: string; label: string; people: number; fromPrevious: number | null };

export type RfwSourceRow = {
  source: string;
  visitors: number;
  formStarts: number;
  signups: number;
  paid: number;
};

export type RfwFunnelSummary = {
  stages: RfwStage[];
  bySource: RfwSourceRow[];
  /** Visitors by the first source this browser ever came from. */
  byFirstSource: { source: string; people: number }[];
  byCampaign: { campaign: string; people: number }[];
  byApp: { app: string; people: number }[];
  byReferrer: { ref: string; people: number }[];
  pages: { page: string; people: number }[];
  sections: { section: string; people: number }[];
  ctaClicks: { cta: string; people: number }[];
  invalidFields: { field: string; people: number }[];
  parentShared: { how: string; people: number }[];
  statuses: { status: RfwStatus; count: number }[];
};

type Parsed = {
  sid: string;
  step: string;
  detail?: string;
  source: string;
  firstSource?: string;
  campaign?: string;
  app?: string;
  ref?: string;
};

function parse(data: unknown): Parsed | null {
  if (!data || typeof data !== "object") return null;
  const d = data as Record<string, unknown>;
  if (typeof d.sid !== "string" || typeof d.step !== "string") return null;
  const str = (v: unknown) => (typeof v === "string" && v ? v : undefined);
  return {
    sid: d.sid,
    step: d.step,
    detail: str(d.detail),
    source: sourceLabel({ source: str(d.source), app: str(d.app) as RfwApp | undefined, ref: str(d.ref) }),
    firstSource: str(d.first_source),
    campaign: str(d.campaign),
    app: str(d.app),
    ref: str(d.ref),
  };
}

/** n as a share of outOf (0..1); null when there's nothing to compare with. */
function share(n: number, outOf: number | null): number | null {
  if (outOf === null) return null;
  if (outOf === 0) return 0;
  return n / outOf;
}

function people(map: Map<string, Set<string>>) {
  return [...map.entries()]
    .map(([key, ids]) => [key, ids.size] as const)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

/**
 * Count people (distinct browsers) per step and per source, then add the
 * sign-ups table's truth for the last two stages: rows saved and rows staff
 * marked paid. Browser events overcount when someone uses two phones, and
 * undercount when tracking is blocked, so sign-ups and paid come from the table.
 */
export function summarizeRfwFunnel(rows: RfwFunnelRow[], signups: RfwSignup[]): RfwFunnelSummary {
  const add = (map: Map<string, Set<string>>, key: string | undefined, sid: string) => {
    if (!key) return;
    if (!map.has(key)) map.set(key, new Set());
    map.get(key)!.add(sid);
  };
  const visitors = new Set<string>();
  const sawApply = new Set<string>();
  const started = new Set<string>();
  const submitted = new Set<string>();
  const sawPay = new Set<string>();
  const sentSlip = new Set<string>();
  const sourceVisitors = new Map<string, Set<string>>();
  const sourceStarts = new Map<string, Set<string>>();
  const firstSources = new Map<string, Set<string>>();
  const campaigns = new Map<string, Set<string>>();
  const apps = new Map<string, Set<string>>();
  const refs = new Map<string, Set<string>>();
  const pages = new Map<string, Set<string>>();
  const sections = new Map<string, Set<string>>();
  const ctas = new Map<string, Set<string>>();
  const invalid = new Map<string, Set<string>>();
  const parent = new Map<string, Set<string>>();

  for (const row of rows) {
    const e = parse(row.event_data);
    if (!e) continue;
    switch (e.step) {
      case "view":
        visitors.add(e.sid);
        add(pages, e.detail, e.sid);
        if (e.detail === "apply") sawApply.add(e.sid);
        if (e.detail === "pay") sawPay.add(e.sid);
        add(sourceVisitors, e.source, e.sid);
        add(firstSources, e.firstSource ?? e.source, e.sid);
        add(campaigns, e.campaign, e.sid);
        add(apps, e.app, e.sid);
        add(refs, e.ref, e.sid);
        break;
      case "section_view":
        add(sections, e.detail, e.sid);
        break;
      case "cta_click":
        add(ctas, e.detail, e.sid);
        break;
      case "form_start":
        started.add(e.sid);
        add(sourceStarts, e.source, e.sid);
        break;
      case "invalid":
        for (const f of (e.detail ?? "").split(",").filter(Boolean)) add(invalid, f, e.sid);
        break;
      case "submitted":
        // Asking for a call, or a winner's free sign-up, isn't a step towards the pay page.
        if (e.detail !== "talk" && e.detail !== "winner") submitted.add(e.sid);
        break;
      case "slip_sent":
        sentSlip.add(e.sid);
        break;
      case "parent_shared":
        add(parent, e.detail, e.sid);
        break;
    }
  }

  // Someone who asked to talk first, or a winner who pays nothing, counts as a sign-up once they join.
  const joined = (s: RfwSignup) => s.status === "paid" || s.status === "free";
  const sideDoor = (s: RfwSignup) => s.form === "talk" || s.form === "winner";
  const live = signups.filter((s) => s.status !== "declined" && (!sideDoor(s) || joined(s)));
  const talks = signups.filter((s) => s.form === "talk");
  const winners = signups.filter((s) => s.form === "winner");
  const paid = signups.filter((s) => s.status === "paid");
  // Each stage's share is out of the stage it names; /shift/high is a side
  // door (the quick form is on the info page), so it has no share.
  const raw: { key: string; label: string; people: number; outOf: number | null }[] = [
    { key: "visitors", label: "Opened a Request for Winners page", people: visitors.size, outOf: null },
    { key: "apply", label: "Opened /shift/high (full form)", people: sawApply.size, outOf: null },
    { key: "form_start", label: "Started a form", people: started.size, outOf: visitors.size },
    { key: "submitted", label: "Sent a form (browsers)", people: submitted.size, outOf: started.size },
    { key: "talk", label: "Asked to talk first (table)", people: talks.length, outOf: null },
    { key: "winner", label: "Winners' free sign-ups (table)", people: winners.length, outOf: null },
    { key: "signups", label: "Sign-ups saved (table, not declined)", people: live.length, outOf: null },
    { key: "pay", label: "Opened the pay page", people: sawPay.size, outOf: submitted.size },
    { key: "slip", label: "Sent a slip (browsers)", people: sentSlip.size, outOf: sawPay.size },
    { key: "paid", label: "Paid (marked by staff)", people: paid.length, outOf: live.length },
  ];
  const stages: RfwStage[] = raw.map(({ key, label, people: n, outOf }) => ({
    key,
    label,
    people: n,
    fromPrevious: share(n, outOf),
  }));

  const sourceKeys = new Set<string>([...sourceVisitors.keys(), ...signups.map((s) => s.source)]);
  const bySource = [...sourceKeys]
    .map((source) => ({
      source,
      visitors: sourceVisitors.get(source)?.size ?? 0,
      formStarts: sourceStarts.get(source)?.size ?? 0,
      signups: live.filter((s) => s.source === source).length,
      paid: paid.filter((s) => s.source === source).length,
    }))
    .sort((a, b) => b.paid - a.paid || b.signups - a.signups || b.visitors - a.visitors || a.source.localeCompare(b.source));

  const statusCounts = RFW_STATUSES.map((status) => ({
    status,
    count: signups.filter((s) => s.status === status).length,
  }));

  return {
    stages,
    bySource,
    byFirstSource: people(firstSources).map(([source, n]) => ({ source, people: n })),
    byCampaign: people(campaigns).map(([campaign, n]) => ({ campaign, people: n })),
    byApp: people(apps).map(([app, n]) => ({ app, people: n })),
    byReferrer: people(refs).map(([ref, n]) => ({ ref, people: n })),
    pages: people(pages).map(([page, n]) => ({ page, people: n })),
    sections: people(sections).map(([section, n]) => ({ section, people: n })),
    ctaClicks: people(ctas).map(([cta, n]) => ({ cta, people: n })),
    invalidFields: people(invalid).map(([field, n]) => ({ field, people: n })),
    parentShared: people(parent).map(([how, n]) => ({ how, people: n })),
    statuses: statusCounts,
  };
}
