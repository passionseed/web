import { heardFromLabel } from "./heard-from";
import { sourceKey } from "./seats";

/**
 * The analysis behind /admin/hackathon/participants: who signed up for
 * Elemental, which channels bring people who pay, when they sign up, how
 * long they take to pay, and where they come from. Pure, so the page and the
 * tests share it. Totals only: no names, contacts or anything else that
 * points at one student leaves this module.
 *
 * Counting rule: cancelled sign-ups are left out everywhere. "Sign-up" is one
 * form sent (one payer); "person" is one member on it.
 */

export type ParticipantMember = { age: number; grade: string | null; school: string };

export type ParticipantRow = {
  status: "pending" | "review" | "paid" | "cancelled";
  source: string | null;
  heardFrom: string | null;
  createdAt: string;
  paidAt: string | null;
  teamId: string | null;
  wantsTeamMatching: boolean;
  buddyPass: boolean;
  /** The contact email also signed up for The Next Decade 2026. Worked out on the server. */
  returning: boolean;
  members: ParticipantMember[];
};

// ---------------------------------------------------------------------------
// Statistics helpers

/**
 * Wilson score interval for a proportion (95% by default). Better than
 * p ± 1.96·se for small samples and rates near 0 or 1, which is all we have.
 */
export function wilson(successes: number, n: number, z = 1.96): { rate: number; lo: number; hi: number } {
  if (n <= 0) return { rate: 0, lo: 0, hi: 0 };
  const p = successes / n;
  const z2 = z * z;
  const denom = 1 + z2 / n;
  const centre = (p + z2 / (2 * n)) / denom;
  const half = (z * Math.sqrt((p * (1 - p)) / n + z2 / (4 * n * n))) / denom;
  return { rate: p, lo: Math.max(0, centre - half), hi: Math.min(1, centre + half) };
}

/** Median of a list of numbers; null when empty. */
export function median(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

// ---------------------------------------------------------------------------
// Bangkok time

const BANGKOK_OFFSET_MS = 7 * 60 * 60 * 1000;
const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

function bangkok(iso: string): Date {
  return new Date(Date.parse(iso) + BANGKOK_OFFSET_MS);
}

/** Monday first, as Thai calendars and school timetables are. */
export const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;
/** Three-hour blocks: with ~100 sign-ups a 7×24 grid is mostly empty cells. */
export const HOUR_BLOCKS = ["00–03", "03–06", "06–09", "09–12", "12–15", "15–18", "18–21", "21–24"] as const;

// ---------------------------------------------------------------------------
// Output types

export type RateRow = {
  label: string;
  n: number;
  paid: number;
  rate: number;
  lo: number;
  hi: number;
  /** Under MIN_N sign-ups: the interval is too wide to read anything into. */
  small: boolean;
};

export type CountBar = { label: string; paid: number; unpaid: number };

export type SchoolRowOut = { name: string; people: number; paid: number; signups: number };

export type DayRow = { date: string; paid: number; unpaid: number };

export type ParticipantAnalysis = {
  signups: number;
  people: number;
  paidSignups: number;
  paidPeople: number;
  /** Paid sign-ups over sign-ups, with its 95% interval. */
  paidRate: { rate: number; lo: number; hi: number };
  schools: number;
  teams: number;
  returningPeople: number;
  medianMinutesToPay: number | null;
  /** Share of paid sign-ups that paid within an hour of signing up. */
  paidWithinHourShare: number | null;

  daily: DayRow[];
  /** Paid people per day over the last 7 Bangkok days (today included), and the days left to sign up. */
  runRate: { perDay: number; daysLeft: number; projectedPaid: number } | null;

  links: RateRow[];
  heard: RateRow[];
  /** Plain-language read of the channel table, or null when too few to compare. */
  channelRead: string | null;

  /** heat[weekday][block] = sign-ups, Bangkok time. */
  heat: number[][];
  heatMax: number;
  busiest: { weekday: string; block: string; n: number } | null;

  timeToPay: { label: string; n: number }[];
  unpaidAge: { label: string; n: number }[];

  ages: CountBar[];
  grades: CountBar[];

  topSchools: SchoolRowOut[];
  /** Share of people from the TOP_SCHOOLS schools listed. */
  topSchoolsShare: number;
  /** Schools that sent exactly one person. */
  singlePersonSchools: number;
  /** Schools that sent 3 or more people: partner leads. */
  clusterSchools: number;

  /** People per team, over teams with at least one live sign-up. */
  teamSizes: { label: string; n: number }[];
  soloNoTeam: number;
  wantsMatching: number;
  buddyPasses: number;
};

export const MIN_N = 10;
export const TOP_SCHOOLS = 15;

// ---------------------------------------------------------------------------
// Grouping

/** ?src= values grouped so poster-8 and poster-9 count as "poster". */
export function linkGroup(raw: string | null): string {
  const k = sourceKey(raw);
  if (k === "team") return "Team invite link";
  if (k === "direct") return "No tracked link";
  if (k.startsWith("poster")) return "Poster";
  if (k === "ig" || k === "igbio" || k.startsWith("ig-") || k.startsWith("ig_")) return "Instagram";
  if (k === "camphub" || k === "camp_hub") return "Camp Hub";
  if (k === "home") return "passionseed.org";
  return k;
}

export const NO_ANSWER = "Not asked yet";

export function heardGroup(raw: string | null): string {
  if (!raw) return NO_ANSWER;
  return heardFromLabel(raw) || "Other";
}

/**
 * A key that treats "โรงเรียนสตรีวิทยา", "รร.สตรีวิทยา" and "สตรีวิทยา " as
 * one school. Free text, so it is a best effort, not a register.
 */
export function schoolKey(raw: string): string {
  return raw
    .normalize("NFC")
    .toLowerCase()
    .replace(/\s+/g, "")
    .replace(/^(โรงเรียน|รร\.?|ร\.ร\.?)/, "")
    .replace(/^school/, "")
    .replace(/[.,'"()]/g, "");
}

export const AGE_GROUPS = ["14 or under", "15", "16", "17", "18", "19 or over"] as const;
export function ageGroup(age: number): (typeof AGE_GROUPS)[number] {
  if (age <= 14) return "14 or under";
  if (age >= 19) return "19 or over";
  return String(age) as (typeof AGE_GROUPS)[number];
}

const GRADE_LABEL: Record<string, string> = { m1: "M.1", m2: "M.2", m3: "M.3", m4: "M.4", m5: "M.5", m6: "M.6" };
export const GRADE_ORDER = ["M.1", "M.2", "M.3", "M.4", "M.5", "M.6", "Other", NO_ANSWER];
export function gradeGroup(raw: string | null): string {
  if (!raw) return NO_ANSWER;
  return GRADE_LABEL[raw.toLowerCase()] ?? "Other";
}

type Bucket = { label: string; upTo: number };
export const WAIT_BUCKETS: Bucket[] = [
  { label: "Under 5 min", upTo: 5 * MINUTE },
  { label: "5–60 min", upTo: HOUR },
  { label: "1–6 hours", upTo: 6 * HOUR },
  { label: "6–24 hours", upTo: DAY },
  { label: "1–3 days", upTo: 3 * DAY },
  { label: "Over 3 days", upTo: Infinity },
];

function bucketize(ms: number[]): { label: string; n: number }[] {
  const out = WAIT_BUCKETS.map((b) => ({ label: b.label, n: 0 }));
  for (const v of ms) out[WAIT_BUCKETS.findIndex((b) => v < b.upTo)].n += 1;
  return out;
}

function rateRows(groups: Map<string, { n: number; paid: number }>, pinLast: string[]): RateRow[] {
  return [...groups.entries()]
    .map(([label, g]) => ({ label, n: g.n, paid: g.paid, ...wilson(g.paid, g.n), small: g.n < MIN_N }))
    .sort((a, b) => {
      const pa = pinLast.includes(a.label) ? 1 : 0;
      const pb = pinLast.includes(b.label) ? 1 : 0;
      return pa - pb || b.n - a.n || a.label.localeCompare(b.label);
    });
}

const pct = (v: number) => `${Math.round(v * 100)}%`;

/**
 * Compare the best and worst channel that both have MIN_N sign-ups. Say the
 * difference is real only when their 95% intervals don't overlap; otherwise
 * say it could be chance, so nobody moves budget on noise.
 */
export function readChannels(rows: readonly RateRow[]): string | null {
  const big = rows.filter((r) => !r.small);
  if (big.length < 2) return null;
  const sorted = [...big].sort((a, b) => b.rate - a.rate);
  const best = sorted[0];
  const worst = sorted[sorted.length - 1];
  if (best.rate === worst.rate) return `${best.label} and ${worst.label} pay at the same rate (${pct(best.rate)}).`;
  const head = `${best.label} pays ${pct(best.rate)} of the time (${best.paid} of ${best.n}); ${worst.label} ${pct(worst.rate)} (${worst.paid} of ${worst.n}).`;
  return worst.hi < best.lo
    ? `${head} The gap is bigger than chance: the 95% ranges don't overlap.`
    : `${head} The 95% ranges overlap, so with this many sign-ups the gap could still be chance.`;
}

// ---------------------------------------------------------------------------
// The analysis

export function analyzeParticipants(
  all: readonly ParticipantRow[],
  opts: { now: Date; closesOn: string; paceStart?: string },
): ParticipantAnalysis {
  const rows = all.filter((r) => r.status !== "cancelled");
  const now = opts.now.getTime();
  const isPaid = (r: ParticipantRow) => r.status === "paid";

  // Totals
  let people = 0;
  let paidPeople = 0;
  let returningPeople = 0;
  for (const r of rows) {
    people += r.members.length;
    if (isPaid(r)) paidPeople += r.members.length;
    if (r.returning) returningPeople += r.members.length;
  }
  const paidRows = rows.filter(isPaid);
  const waits = paidRows.filter((r) => r.paidAt).map((r) => Math.max(0, Date.parse(r.paidAt!) - Date.parse(r.createdAt)));

  // Daily, by Bangkok date of sign-up, people
  const byDay = new Map<string, DayRow>();
  for (const r of rows) {
    const d = bangkok(r.createdAt).toISOString().slice(0, 10);
    const row = byDay.get(d) ?? { date: d, paid: 0, unpaid: 0 };
    if (isPaid(r)) row.paid += r.members.length;
    else row.unpaid += r.members.length;
    byDay.set(d, row);
  }
  const today = bangkok(opts.now.toISOString()).toISOString().slice(0, 10);
  const daily: DayRow[] = [];
  const firstDay = [...byDay.keys()].sort()[0] ?? opts.paceStart;
  if (firstDay) {
    for (let t = Date.parse(`${firstDay}T00:00:00Z`); t <= Date.parse(`${today}T00:00:00Z`); t += DAY) {
      const d = new Date(t).toISOString().slice(0, 10);
      daily.push(byDay.get(d) ?? { date: d, paid: 0, unpaid: 0 });
    }
  }

  // Run rate: paid people by the Bangkok day they paid, last 7 days.
  const weekAgo = Date.parse(`${today}T00:00:00Z`) - 6 * DAY;
  let paidLast7 = 0;
  for (const r of paidRows) {
    if (!r.paidAt) continue;
    const day = Date.parse(`${bangkok(r.paidAt).toISOString().slice(0, 10)}T00:00:00Z`);
    if (day >= weekAgo) paidLast7 += r.members.length;
  }
  const daysLeft = Math.max(
    0,
    Math.round((Date.parse(`${opts.closesOn}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / DAY) + 1,
  );
  const perDay = paidLast7 / 7;
  const runRate = rows.length ? { perDay, daysLeft, projectedPaid: Math.round(paidPeople + perDay * daysLeft) } : null;

  // Channels
  const linkMap = new Map<string, { n: number; paid: number }>();
  const heardMap = new Map<string, { n: number; paid: number }>();
  for (const r of rows) {
    for (const [map, key] of [
      [linkMap, linkGroup(r.source)],
      [heardMap, heardGroup(r.heardFrom)],
    ] as const) {
      const g = map.get(key) ?? { n: 0, paid: 0 };
      g.n += 1;
      if (isPaid(r)) g.paid += 1;
      map.set(key, g);
    }
  }
  const links = rateRows(linkMap, ["No tracked link"]);
  const heard = rateRows(heardMap, ["Other", NO_ANSWER]);

  // When they sign up
  const heat = WEEKDAYS.map(() => HOUR_BLOCKS.map(() => 0));
  for (const r of rows) {
    const b = bangkok(r.createdAt);
    const wd = (b.getUTCDay() + 6) % 7;
    heat[wd][Math.floor(b.getUTCHours() / 3)] += 1;
  }
  let heatMax = 0;
  let busiest: ParticipantAnalysis["busiest"] = null;
  heat.forEach((row, wd) =>
    row.forEach((n, blk) => {
      if (n > heatMax) {
        heatMax = n;
        busiest = { weekday: WEEKDAYS[wd], block: HOUR_BLOCKS[blk], n };
      }
    }),
  );

  // Waiting: paid wait, and how long unpaid ones have been sitting.
  const unpaidAges = rows.filter((r) => r.status === "pending").map((r) => Math.max(0, now - Date.parse(r.createdAt)));

  // Ages and grades, people
  const ageMap = new Map<string, CountBar>(AGE_GROUPS.map((l) => [l, { label: l, paid: 0, unpaid: 0 }]));
  const gradeMap = new Map<string, CountBar>();
  for (const r of rows) {
    for (const m of r.members) {
      const a = ageMap.get(ageGroup(m.age))!;
      const gl = gradeGroup(m.grade);
      const g = gradeMap.get(gl) ?? { label: gl, paid: 0, unpaid: 0 };
      if (isPaid(r)) {
        a.paid += 1;
        g.paid += 1;
      } else {
        a.unpaid += 1;
        g.unpaid += 1;
      }
      gradeMap.set(gl, g);
    }
  }
  const grades = [...gradeMap.values()].sort((a, b) => GRADE_ORDER.indexOf(a.label) - GRADE_ORDER.indexOf(b.label));

  // Schools
  const schoolMap = new Map<string, { names: Map<string, number>; people: number; paid: number; regs: Set<number> }>();
  rows.forEach((r, i) => {
    for (const m of r.members) {
      const name = m.school.trim().replace(/\s+/g, " ");
      const key = schoolKey(name);
      if (!key) continue;
      const s = schoolMap.get(key) ?? { names: new Map(), people: 0, paid: 0, regs: new Set<number>() };
      s.names.set(name, (s.names.get(name) ?? 0) + 1);
      s.people += 1;
      if (isPaid(r)) s.paid += 1;
      s.regs.add(i);
      schoolMap.set(key, s);
    }
  });
  const schoolList: SchoolRowOut[] = [...schoolMap.values()]
    .map((s) => ({
      // The spelling most people used.
      name: [...s.names.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0][0],
      people: s.people,
      paid: s.paid,
      signups: s.regs.size,
    }))
    .sort((a, b) => b.people - a.people || b.paid - a.paid || a.name.localeCompare(b.name));
  const topSchools = schoolList.slice(0, TOP_SCHOOLS);
  const schooledPeople = schoolList.reduce((n, s) => n + s.people, 0);

  // Teams
  const teamPeople = new Map<string, number>();
  let soloNoTeam = 0;
  for (const r of rows) {
    if (r.teamId) teamPeople.set(r.teamId, (teamPeople.get(r.teamId) ?? 0) + r.members.length);
    else soloNoTeam += r.members.length;
  }
  const sizeCounts = new Map<string, number>();
  for (const n of teamPeople.values()) {
    const label = n >= 5 ? "5+" : String(n);
    sizeCounts.set(label, (sizeCounts.get(label) ?? 0) + 1);
  }
  const teamSizes = ["1", "2", "3", "4", "5+"].map((label) => ({ label, n: sizeCounts.get(label) ?? 0 }));

  const paidRateStats = wilson(paidRows.length, rows.length);
  const medianWait = median(waits);

  return {
    signups: rows.length,
    people,
    paidSignups: paidRows.length,
    paidPeople,
    paidRate: paidRateStats,
    schools: schoolList.length,
    teams: teamPeople.size,
    returningPeople,
    medianMinutesToPay: medianWait === null ? null : medianWait / MINUTE,
    paidWithinHourShare: waits.length ? waits.filter((w) => w < HOUR).length / waits.length : null,
    daily,
    runRate,
    links,
    heard,
    channelRead: readChannels(links),
    heat,
    heatMax,
    busiest,
    timeToPay: bucketize(waits),
    unpaidAge: bucketize(unpaidAges),
    ages: [...ageMap.values()],
    grades,
    topSchools,
    topSchoolsShare: schooledPeople ? topSchools.reduce((n, s) => n + s.people, 0) / schooledPeople : 0,
    singlePersonSchools: schoolList.filter((s) => s.people === 1).length,
    clusterSchools: schoolList.filter((s) => s.people >= 3).length,
    teamSizes,
    soloNoTeam,
    wantsMatching: rows.filter((r) => r.wantsTeamMatching).length,
    buddyPasses: rows.filter((r) => r.buddyPass).length,
  };
}

/**
 * The few sentences at the top of the page: what the numbers say, worst news
 * first. Each one only appears when the data supports it.
 */
export function keyFindings(a: ParticipantAnalysis, target: number): string[] {
  const out: string[] = [];
  if (a.runRate && a.runRate.daysLeft > 0) {
    const gap = target - a.runRate.projectedPaid;
    const need = Math.max(0, target - a.paidPeople) / a.runRate.daysLeft;
    out.push(
      gap > 0
        ? `At the last 7 days' pace (${a.runRate.perDay.toFixed(1)} paid a day) we reach about ${a.runRate.projectedPaid} of ${target} paid. Hitting ${target} needs ${need.toFixed(0)} a day for the ${a.runRate.daysLeft} days left.`
        : `At the last 7 days' pace (${a.runRate.perDay.toFixed(1)} paid a day) we pass ${target} paid before sign-up closes.`,
    );
  }
  if (a.channelRead) out.push(a.channelRead);
  const waiting = a.unpaidAge.slice(3).reduce((n, b) => n + b.n, 0);
  if (waiting > 0 && a.paidWithinHourShare !== null) {
    out.push(
      `${pct(a.paidWithinHourShare)} of people who pay do it within an hour. ${waiting} unpaid sign-ups have waited 6 hours or more: past the point most people pay on their own, so they need a nudge.`,
    );
  }
  const loneTeams = a.teamSizes.find((t) => t.label === "1")?.n ?? 0;
  if (loneTeams > 0) {
    out.push(
      `${loneTeams} of ${a.teams} teams have just one person. Each needs at least one more to compete, so each is a ready reason to invite a friend.`,
    );
  }
  if (a.busiest) out.push(`Most sign-ups come ${a.busiest.weekday} ${a.busiest.block} Bangkok time (${a.busiest.n}). Time posts and reminders just before it.`);
  if (a.clusterSchools > 0) {
    out.push(`${a.clusterSchools} schools sent 3 or more people, and ${a.singlePersonSchools} sent one. Schools with a group are the ones to ask for a teacher contact.`);
  }
  return out;
}

// ---------------------------------------------------------------------------
// Filters (the dashboard's filter row and click-to-filter on every chart)

export type RangeKey = "all" | "7d" | "3d" | "1d";
export type StatusKey = "all" | "paid" | "unpaid";

export type ParticipantFilters = {
  /** Sign-ups made in the last N Bangkok days, today included. */
  range: RangeKey;
  status: StatusKey;
  links: string[];
  heard: string[];
  grades: string[];
  ages: string[];
  /** schoolKey() of one school. */
  school: string | null;
  /** One Bangkok date (YYYY-MM-DD). */
  day: string | null;
  /** One weekday × 3-hour block of the heatmap. */
  slot: { weekday: number; block: number } | null;
};

export const NO_FILTERS: ParticipantFilters = {
  range: "all",
  status: "all",
  links: [],
  heard: [],
  grades: [],
  ages: [],
  school: null,
  day: null,
  slot: null,
};

const RANGE_DAYS: Record<RangeKey, number | null> = { all: null, "7d": 7, "3d": 3, "1d": 1 };

export function bangkokDay(iso: string): string {
  return bangkok(iso).toISOString().slice(0, 10);
}

export function isFiltered(f: ParticipantFilters): boolean {
  return (
    f.range !== "all" ||
    f.status !== "all" ||
    f.links.length > 0 ||
    f.heard.length > 0 ||
    f.grades.length > 0 ||
    f.ages.length > 0 ||
    f.school !== null ||
    f.day !== null ||
    f.slot !== null
  );
}

/**
 * The rows that match every filter. Grade, age and school are about people,
 * so a sign-up keeps only its matching members and is dropped when none
 * match; the rest are about the sign-up as a whole.
 */
export function filterRows(rows: readonly ParticipantRow[], f: ParticipantFilters, now: Date): ParticipantRow[] {
  const days = RANGE_DAYS[f.range];
  const today = bangkokDay(now.toISOString());
  const from = days ? new Date(Date.parse(`${today}T00:00:00Z`) - (days - 1) * DAY).toISOString().slice(0, 10) : null;
  const memberFilter = f.grades.length > 0 || f.ages.length > 0 || f.school !== null;

  const out: ParticipantRow[] = [];
  for (const r of rows) {
    if (r.status === "cancelled") continue;
    if (f.status === "paid" && r.status !== "paid") continue;
    if (f.status === "unpaid" && r.status === "paid") continue;
    const d = bangkokDay(r.createdAt);
    if (from && d < from) continue;
    if (f.day && d !== f.day) continue;
    if (f.links.length && !f.links.includes(linkGroup(r.source))) continue;
    if (f.heard.length && !f.heard.includes(heardGroup(r.heardFrom))) continue;
    if (f.slot) {
      const b = bangkok(r.createdAt);
      if ((b.getUTCDay() + 6) % 7 !== f.slot.weekday || Math.floor(b.getUTCHours() / 3) !== f.slot.block) continue;
    }
    if (!memberFilter) {
      out.push(r);
      continue;
    }
    const members = r.members.filter(
      (m) =>
        (!f.grades.length || f.grades.includes(gradeGroup(m.grade))) &&
        (!f.ages.length || f.ages.includes(ageGroup(m.age))) &&
        (f.school === null || schoolKey(m.school) === f.school),
    );
    if (members.length) out.push({ ...r, members });
  }
  return out;
}

// ---------------------------------------------------------------------------
// Colour by: people per day split by one dimension

export type ColorBy = "status" | "link" | "heard" | "grade";

/** The group a person falls in for a colour-by dimension. */
export function groupOf(by: ColorBy, r: ParticipantRow, m: ParticipantMember): string {
  if (by === "status") return r.status === "paid" ? "Paid" : "Not paid yet";
  if (by === "link") return linkGroup(r.source);
  if (by === "heard") return heardGroup(r.heardFrom);
  return gradeGroup(m.grade);
}

export type DayStack = { date: string; total: number; parts: Record<string, number> };

/** People per Bangkok day, split into groups, with empty days filled in. */
export function dailyBy(
  rows: readonly ParticipantRow[],
  by: ColorBy,
  span: { from: string; to: string },
): DayStack[] {
  const byDay = new Map<string, DayStack>();
  for (let t = Date.parse(`${span.from}T00:00:00Z`); t <= Date.parse(`${span.to}T00:00:00Z`); t += DAY) {
    const date = new Date(t).toISOString().slice(0, 10);
    byDay.set(date, { date, total: 0, parts: {} });
  }
  for (const r of rows) {
    if (r.status === "cancelled") continue;
    const day = byDay.get(bangkokDay(r.createdAt));
    if (!day) continue;
    for (const m of r.members) {
      const g = groupOf(by, r, m);
      day.parts[g] = (day.parts[g] ?? 0) + 1;
      day.total += 1;
    }
  }
  return [...byDay.values()];
}

export type CrossCell = { total: number; paid: number; parts: Record<string, number> };

/** People per row key (age group, grade, school…), split by the colour-by dimension. */
export function crossTab(
  rows: readonly ParticipantRow[],
  keyOf: (r: ParticipantRow, m: ParticipantMember) => string | null,
  by: ColorBy,
): Map<string, CrossCell> {
  const out = new Map<string, CrossCell>();
  for (const r of rows) {
    if (r.status === "cancelled") continue;
    for (const m of r.members) {
      const k = keyOf(r, m);
      if (!k) continue;
      const cell = out.get(k) ?? { total: 0, paid: 0, parts: {} };
      const g = groupOf(by, r, m);
      cell.parts[g] = (cell.parts[g] ?? 0) + 1;
      cell.total += 1;
      if (r.status === "paid") cell.paid += 1;
      out.set(k, cell);
    }
  }
  return out;
}
