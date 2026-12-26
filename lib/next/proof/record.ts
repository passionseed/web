import type { Artifact, Decision, Evidence, EvidenceKind, Need, NeedKind, Person, Problem, Project, Team, Words, World } from "../types";
import { beforeAfter, type BeforeAfter } from "../problems/count";
import { daysBetween } from "../world/dates";
import { personOf, problemOf, projectOf, teamOf } from "../world/select";

/**
 * How we know a line happened.
 * said: the team says so. shown: there is something to look at.
 * confirmed: the partner of that project says it happened.
 * disputed: the partner says it wasn't like that. It then counts for nothing.
 */
export type Trust = "said" | "shown" | "confirmed" | "disputed";

/** After this many days without asking the partner again, "still using it" is old news. */
export const STALE_AFTER_DAYS = 14;

export interface Line {
  id: string;
  projectId: string;
  kind: EvidenceKind;
  at: string;
  recordedAt: string;
  by: string[];
  what: string;
  learned?: Words;
  artifact?: Artifact;
  answers?: string;
  adultId?: string;
  sample: boolean;
  trust: Trust;
  /** The partner's latest word on this line, when they said something. */
  partnerSaid?: { byId: string; at: string; words?: Words };
  /** The day the partner first used the version this line handed over. */
  partnerUsedAt?: string;
  /** Teammates or mentors who back up who did it. Says nothing about whether it worked. */
  whoBackedBy: string[];
  reflections: Evidence["reflections"];
}

export type OutcomeState = "going" | "tried" | "fixing" | "kept" | "stopped";

export interface Outcome {
  state: OutcomeState;
  /** When the partner last said so (or the last line, while nothing is decided). */
  at: string | null;
  decision: Decision | null;
  /** Different days the partner really used it, counted by the thing itself. Never worked out from the calendar. */
  usedOnDays: number;
  /** Kept, but nobody has asked the partner again and it hasn't been used for a while. */
  stale: boolean;
  /** Lines the team added after the partner stopped or asked for a fix. */
  afterwards: Line[];
}

/** The partner's own count, and on how many of the days counted during the trial the thing was really used. */
export type Measured = Extract<BeforeAfter, { ready: true }> & { usedDays: number };

export interface ProjectRecord {
  project: Project;
  problem: Problem;
  team: Team;
  partnerId: string;
  /** Every line that isn't disputed, oldest first. */
  lines: Line[];
  /** For the team and our staff only. */
  disputed: Line[];
  decisions: Decision[];
  outcome: Outcome;
  /** What the partner counted before and during the trial, when both sides have enough days. */
  measured: Measured | null;
}

export interface PersonProject extends ProjectRecord {
  /** Lines with this person's name on them. */
  own: Line[];
  others: Line[];
  /** The line that says most about this person: their own work, confirmed, then done alone, then making over talking. */
  best: Line | null;
}

export interface Did {
  kind: NeedKind;
  because: { projectId: string; ids: string[] }[];
}

export type Unknown =
  "nothing-confirmed" | "not-tried-yet" | "one-partner-only" | "not-asked-lately" | "who-did-it-not-backed" | "not-counted";

export interface PersonRecord {
  person: Person;
  projects: PersonProject[];
  did: Did[];
  unknowns: Unknown[];
}

/** Trying it out is the partner's doing, so a try never counts as something a maker did. */
const didBy = (line: Line, personId: string) => line.kind !== "try" && line.by.includes(personId);

const byTime = (a: { at: string }, b: { at: string }) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0);

/** The latest word from one person wins, so a partner can change their mind. */
function latestBy(evidence: Evidence, byId: string | undefined) {
  return evidence.confirmations
    .filter((c) => c.byId === byId)
    .sort(byTime)
    .at(-1);
}

export function partnerOf(world: World, projectId: string): string | undefined {
  return problemOf(world, projectOf(world, projectId)?.problemId)?.ownerId;
}

/** The day the partner first used the very version this line handed over. Using it proves it arrived. */
function usedOn(world: World, evidence: Evidence): string | undefined {
  const version = evidence.artifact?.type === "handover" ? evidence.artifact.version : undefined;
  if (version === undefined) return undefined;
  return projectOf(world, evidence.projectId)?.tryDays.find((day) => day.version === version && day.result !== "notUsed")?.date;
}

/**
 * Only the project's own partner can turn a line to ink, or take it away: by saying so,
 * or by using what was handed over. Neither says who made it. A line filled in with the
 * preview's sample button stays in pencil whatever they say, because nobody did it.
 */
export function trustOf(world: World, evidence: Evidence): Trust {
  const said = latestBy(evidence, partnerOf(world, evidence.projectId));
  if (said && !said.agrees) return "disputed";
  if (!evidence.sample && (said || usedOn(world, evidence))) return "confirmed";
  return evidence.artifact ? "shown" : "said";
}

function lineOf(world: World, evidence: Evidence, partnerId: string): Line {
  const said = latestBy(evidence, partnerId);
  const { id, projectId, kind, at, recordedAt, by, what, learned, artifact, answers, adultId, reflections } = evidence;
  return {
    id,
    projectId,
    kind,
    at,
    recordedAt,
    by,
    what,
    learned,
    artifact,
    answers,
    adultId,
    reflections,
    sample: Boolean(evidence.sample),
    trust: trustOf(world, evidence),
    partnerSaid: said && { byId: said.byId, at: said.at, words: said.words },
    partnerUsedAt: usedOn(world, evidence),
    whoBackedBy: [...new Set(evidence.confirmations.map((c) => c.byId))].filter(
      (who) => who !== partnerId && !by.includes(who) && latestBy(evidence, who)?.agrees,
    ),
  };
}

function outcomeOf(project: Project, lines: Line[], decisions: Decision[], now: string): Outcome {
  const last = decisions.at(-1) ?? null;
  const useDays = Object.keys(project.tool.uses)
    .filter((day) => project.tool.uses[day] > 0)
    .sort();
  const base = { usedOnDays: useDays.length, decision: last, stale: false, afterwards: [] as Line[] };
  if (!last) {
    const tried = lines.some((l) => l.kind === "try") || useDays.length > 0;
    return { ...base, state: tried ? "tried" : "going", at: lines.at(-1)?.at ?? null };
  }
  if (last.choice === "keep") {
    const lastSign = [last.at, useDays.at(-1) ?? ""].sort().at(-1)!;
    return { ...base, state: "kept", at: last.at, stale: daysBetween(lastSign, now) > STALE_AFTER_DAYS };
  }
  return {
    ...base,
    state: last.choice === "stop" ? "stopped" : "fixing",
    at: last.at,
    afterwards: lines.filter((l) => l.at > last.at),
  };
}

/** Every counted day stays in, used or not, so the days that went badly can't be left out. */
function measuredOf(problem: Problem, project: Project): Measured | null {
  const counted = beforeAfter(problem, project);
  if (!counted.ready) return null;
  const used = new Set(project.tryDays.filter((day) => day.result !== "notUsed").map((day) => day.date));
  return { ...counted, usedDays: problem.marks.filter((mark) => used.has(mark.date)).length };
}

export function projectRecordOf(world: World, projectId: string): ProjectRecord | null {
  const project = projectOf(world, projectId);
  const problem = problemOf(world, project?.problemId);
  const team = teamOf(world, project?.teamId);
  if (!project || !problem || !team) return null;
  const all = world.evidence
    // A decision is shown from the decision itself, so its evidence twin would be a second copy.
    .filter((e) => e.projectId === projectId && e.kind !== "decision")
    .map((e) => lineOf(world, e, problem.ownerId))
    .sort(byTime);
  const lines = all.filter((l) => l.trust !== "disputed");
  // Only the partner of this project can decide on it.
  const decisions = project.decisions.filter((d) => d.byId === problem.ownerId).sort(byTime);
  return {
    project,
    problem,
    team,
    partnerId: problem.ownerId,
    lines,
    disputed: all.filter((l) => l.trust === "disputed"),
    decisions,
    outcome: outcomeOf(project, lines, decisions, world.now),
    measured: measuredOf(problem, project),
  };
}

const TRUST_WEIGHT: Record<Trust, number> = { confirmed: 2, shown: 1, said: 0, disputed: -1 };
const KIND_WEIGHT: Record<EvidenceKind, number> = { fix: 5, build: 4, try: 3, sketch: 2, talk: 1, visit: 1, decision: 0 };

function bestLine(own: Line[]): Line | null {
  const ranked = [...own].sort(
    (a, b) =>
      Number(a.sample) - Number(b.sample) ||
      TRUST_WEIGHT[b.trust] - TRUST_WEIGHT[a.trust] ||
      Number(b.by.length === 1) - Number(a.by.length === 1) ||
      KIND_WEIGHT[b.kind] - KIND_WEIGHT[a.kind] ||
      byTime(b, a),
  );
  return ranked[0] ?? null;
}

/** Which lines or decisions in one project meet a need, or null when it isn't met. */
function meets(kind: NeedKind, record: ProjectRecord, world: World): string[] | null {
  const { lines, decisions } = record;
  const ids = (items: { id: string }[]) => (items.length ? items.map((item) => item.id) : null);
  switch (kind) {
    case "talked-first": {
      const firstMade = lines.find((l) => l.kind === "sketch" || l.kind === "build");
      return ids(
        lines.filter((l) => (l.kind === "talk" || l.kind === "visit") && l.trust === "confirmed" && (!firstMade || l.at < firstMade.at)),
      );
    }
    case "handed-over":
      return ids(lines.filter((l) => l.kind === "try" && l.trust === "confirmed")) ?? ids(decisions.slice(0, 1));
    case "fixed-after-feedback": {
      const asked = new Map<string, string>();
      for (const l of lines) if (l.kind === "try") asked.set(l.id, l.at);
      for (const d of decisions) if (d.choice !== "keep") asked.set(d.id, d.at);
      // A fix may point at the decision's evidence line instead of the decision.
      for (const e of world.evidence) if (e.artifact?.type === "decision" && asked.has(e.artifact.decisionId)) asked.set(e.id, e.at);
      for (const fix of lines) {
        const askedAt = fix.kind === "fix" && fix.answers ? asked.get(fix.answers) : undefined;
        if (askedAt === undefined || askedAt > fix.at) continue;
        // The team saying "we fixed it" isn't enough: the partner has to have met the fixed version.
        if (fix.trust === "confirmed") return [fix.id];
        const met = decisions.find((d) => d.at > fix.at) ?? lines.find((l) => l.kind === "try" && l.trust === "confirmed" && l.at > fix.at);
        if (met) return [fix.id, met.id];
      }
      return null;
    }
    case "partner-decided":
      return ids(decisions.filter((d) => d.choice !== "fix" && d.why.trim()));
    case "kept":
      return ids(decisions.filter((d) => d.choice === "keep"));
  }
}

const DID_ORDER: NeedKind[] = ["kept", "fixed-after-feedback", "handed-over", "talked-first"];

/** What this person must have done themselves before a team's result is said about them. */
const OWN_PART: Record<NeedKind, EvidenceKind[]> = {
  "talked-first": ["talk", "visit"],
  "handed-over": ["build", "fix"],
  "fixed-after-feedback": ["fix"],
  "partner-decided": ["build", "fix", "sketch"],
  kept: ["build", "fix", "sketch"],
};

/** This person's own work that a result rests on. A sample is nobody's work. */
const ownPart = (project: PersonProject, kind: NeedKind): Line[] => project.own.filter((l) => !l.sample && OWN_PART[kind].includes(l.kind));

function didOf(projects: PersonProject[], world: World): Did[] {
  return DID_ORDER.flatMap((kind) => {
    const because = projects.flatMap((p) => {
      const mine = ownPart(p, kind);
      // Someone else's fix says nothing about this person.
      const lines = p.lines.filter((l) => l.kind !== "fix" || mine.includes(l));
      const ids = mine.length ? meets(kind, kind === "fixed-after-feedback" ? { ...p, lines } : p, world) : null;
      return ids ? [{ projectId: p.project.id, ids }] : [];
    });
    return because.length ? [{ kind, because }] : [];
  });
}

export interface Match {
  project: PersonProject;
  /** Their own line that the result rests on. */
  line: Line;
  /** For a fix: what the partner had asked for. */
  asked?: Decision;
}

/** The very thing that makes this person fit "still in use" or "fixed what the user said". */
export function matchOf(record: PersonRecord, kind: NeedKind): Match | null {
  const because = record.did.find((d) => d.kind === kind)?.because[0];
  const project = record.projects.find((p) => p.project.id === because?.projectId);
  if (!because || !project) return null;
  const mine = ownPart(project, kind);
  const line = mine.find((l) => because.ids.includes(l.id)) ?? bestLine(mine);
  if (!line) return null;
  const asked = line.kind === "fix" ? project.decisions.filter((d) => d.choice === "fix" && d.at <= line.at).at(-1) : undefined;
  return { project, line, asked };
}

function unknownsOf(projects: PersonProject[]): Unknown[] {
  if (!projects.length) return [];
  const own = projects.flatMap((p) => p.own);
  const tried = projects.filter((p) => p.outcome.state !== "going");
  const out: Unknown[] = [];
  if (!projects.some((p) => p.decisions.length) && !own.some((l) => l.trust === "confirmed")) out.push("nothing-confirmed");
  if (!tried.length) out.push("not-tried-yet");
  else if (new Set(tried.map((p) => p.partnerId)).size === 1) out.push("one-partner-only");
  if (tried.length && !tried.some((p) => p.measured)) out.push("not-counted");
  if (projects.some((p) => p.outcome.stale)) out.push("not-asked-lately");
  if (own.length && !own.some((l) => l.whoBackedBy.length)) out.push("who-did-it-not-backed");
  return out;
}

const STATE_ORDER: Record<OutcomeState, number> = { kept: 0, fixing: 1, stopped: 1, tried: 2, going: 3 };

export function recordOf(world: World, personId: string): PersonRecord | null {
  const person = personOf(world, personId);
  if (!person) return null;
  const projects = world.projects
    .filter(
      (p) =>
        teamOf(world, p.teamId)?.memberIds.includes(personId) ||
        // Someone who left the team keeps what they did.
        world.evidence.some((e) => e.projectId === p.id && e.kind !== "decision" && e.kind !== "try" && e.by.includes(personId)),
    )
    .flatMap((p) => {
      const record = projectRecordOf(world, p.id);
      if (!record) return [];
      const own = record.lines.filter((l) => didBy(l, personId));
      return [{ ...record, own, others: record.lines.filter((l) => !didBy(l, personId)), best: bestLine(own) }];
    })
    .sort(
      (a, b) =>
        STATE_ORDER[a.outcome.state] - STATE_ORDER[b.outcome.state] || byTime({ at: b.outcome.at ?? "" }, { at: a.outcome.at ?? "" }),
    );
  return { person, projects, did: didOf(projects, world), unknowns: unknownsOf(projects) };
}

export interface Opening {
  open: boolean;
  /** The lines and decisions that opened it. */
  because: string[];
  /** What is still needed, with how many more. */
  missing: Need[];
}

/**
 * Whether a team's proof opens a problem. Counts projects, not lines, so one
 * busy project can't open everything. A project only counts when someone now in
 * the team has their own line in it, so nobody opens a door on a friend's work.
 */
export function opensFor(world: World, teamId: string, problem: Pick<Problem, "needs">): Opening {
  const members = teamOf(world, teamId)?.memberIds ?? [];
  const records = world.projects.flatMap((p) => {
    const record = projectRecordOf(world, p.id);
    return record?.lines.some((l) => members.some((id) => didBy(l, id))) ? [record] : [];
  });
  const because = new Set<string>();
  const missing: Need[] = [];
  for (const need of problem.needs) {
    const met = records.flatMap((r) => {
      const found = meets(need.kind, r, world);
      return found ? [found] : [];
    });
    met.flat().forEach((id) => because.add(id));
    if (met.length < need.count) missing.push({ kind: need.kind, count: need.count - met.length });
  }
  return { open: missing.length === 0, because: [...because], missing };
}

export type WaitingOn = { who: "partner-confirm" | "partner-try" | "partner-decide" | "team-fix"; partnerId: string; projectId: string };

/** One time out of the house: everything this person did at one place on one day. */
export interface Outing {
  id: string;
  projectId: string;
  at: string;
  /** Who else from the team went. */
  with: string[];
  /** Who from our team was responsible. */
  adultId?: string;
  /** Our team's check of the place, time and people, made before that day and for that day. */
  check?: { byId: string; at: string; items: Record<string, boolean> };
  sample: boolean;
}

export interface Week {
  /** The first day of the seven that count. */
  from: string;
  to: string;
  /** This person's own lines in the last seven days, newest first. */
  own: Line[];
  /** What their team did without them. */
  team: Line[];
  decisions: Decision[];
  /** The first time ever this person did something of this kind. */
  firsts: Line[];
  /** Meetings and visits this week, newest first. */
  outside: Outing[];
  waitingOn: WaitingOn | null;
  quiet: boolean;
}

function waitingOnOf(projects: PersonProject[]): WaitingOn | null {
  const live = projects.find((p) => p.outcome.state !== "kept" && p.outcome.state !== "stopped");
  if (!live) return null;
  const { lines, outcome, partnerId } = live;
  const about = { partnerId, projectId: live.project.id };
  const last = lines.at(-1);
  if (outcome.state === "fixing" && !outcome.afterwards.some((l) => l.kind === "fix")) return { who: "team-fix", ...about };
  if (last?.kind === "build" || last?.kind === "fix") return { who: "partner-try", ...about };
  if (last?.kind === "try") return { who: "partner-decide", ...about };
  if ((last?.kind === "talk" || last?.kind === "visit") && !last.partnerSaid) return { who: "partner-confirm", ...about };
  return null;
}

function checkFor(world: World, project: Project, at: string): Outing["check"] {
  const request = world.requests.find((r) => r.state === "accepted" && r.problemId === project.problemId && r.teamId === project.teamId);
  // A check covers the day it was made for, and only counts when it came first.
  if (!request?.check || request.check.at > at || request.meet.date !== at.slice(0, 10)) return undefined;
  return { byId: request.check.byId, at: request.check.at, items: request.check.items };
}

/** The talk and the visit of one afternoon are one outing. */
function outingsOf(world: World, own: Line[], makerId: string): Outing[] {
  const outings: Outing[] = [];
  for (const line of own) {
    const project = line.kind === "talk" || line.kind === "visit" ? projectOf(world, line.projectId) : undefined;
    if (!project) continue;
    const others = line.by.filter((id) => id !== makerId);
    const same = outings.find((o) => o.projectId === line.projectId && o.at.slice(0, 10) === line.at.slice(0, 10));
    if (same) {
      same.with = [...new Set([...same.with, ...others])];
      same.adultId ??= line.adultId;
      same.sample &&= line.sample;
      if (line.at < same.at) same.at = line.at;
    } else {
      outings.push({ id: line.id, projectId: line.projectId, at: line.at, with: others, adultId: line.adultId, sample: line.sample });
    }
  }
  return outings.map((outing) => ({ ...outing, check: checkFor(world, projectOf(world, outing.projectId)!, outing.at) }));
}

export function weekOf(world: World, makerId: string): Week {
  const inWeek = ({ at }: { at: string }) => at <= world.now && daysBetween(at, world.now) < 7;
  const projects = recordOf(world, makerId)?.projects ?? [];
  const newest = <T extends { at: string }>(items: T[]) => items.filter(inWeek).sort(byTime).reverse();
  const own = newest(projects.flatMap((p) => p.own));
  const team = newest(projects.flatMap((p) => p.others));
  const decisions = newest(projects.flatMap((p) => p.decisions));
  // The preview's sample button is nobody's first time.
  const everOwn = projects.flatMap((p) => p.own.filter((l) => !l.sample)).sort(byTime);
  return {
    from: new Date(Date.parse(`${world.now.slice(0, 10)}T00:00:00Z`) - 6 * 86_400_000).toISOString().slice(0, 10),
    to: world.now,
    own,
    team,
    decisions,
    firsts: own.filter((l) => everOwn.find((e) => e.kind === l.kind)?.id === l.id),
    outside: outingsOf(world, own, makerId),
    waitingOn: waitingOnOf(projects),
    quiet: !own.length && !team.length && !decisions.length,
  };
}

/** Who may read a maker's record. One rule, used by every page. */
export function canSee(world: World, viewerId: string, makerId: string): boolean {
  const viewer = personOf(world, viewerId);
  const maker = personOf(world, makerId);
  if (!viewer || maker?.role !== "maker") return false;
  if (viewerId === makerId || maker.parentId === viewerId) return true;
  if (viewer.role === "mentor") return true;
  if (world.teams.some((t) => t.memberIds.includes(viewerId) && t.memberIds.includes(makerId))) return true;
  return maker.sharing === "shared" && viewer.role === "visitor";
}

/** Who reads a project with its people in it: the team, its partner, their parents, our staff, and visitors who may see a member. */
export function knowsTeam(world: World, viewerId: string, projectId: string): boolean {
  const project = projectOf(world, projectId);
  if (!project || !personOf(world, viewerId)) return false;
  if (partnerOf(world, projectId) === viewerId) return true;
  return (teamOf(world, project.teamId)?.memberIds ?? []).some((id) => canSee(world, viewerId, id));
}

/**
 * The same project as anyone in the town may read it: what happened, never who. Names,
 * notes, promises and what the maker thought are taken out here, before anything is drawn.
 */
export function outsideView(record: ProjectRecord): ProjectRecord {
  const line = (l: Line): Line => ({
    ...l,
    by: [],
    whoBackedBy: [],
    learned: undefined,
    reflections: [],
    partnerSaid: l.partnerSaid && { byId: l.partnerSaid.byId, at: l.partnerSaid.at },
  });
  const decision = (d: Decision): Decision => ({ ...d, note: undefined });
  const { project, outcome } = record;
  return {
    ...record,
    project: { ...project, promise: undefined },
    lines: record.lines.map(line),
    disputed: [],
    decisions: record.decisions.map(decision),
    outcome: { ...outcome, decision: outcome.decision && decision(outcome.decision), afterwards: outcome.afterwards.map(line) },
  };
}

/** Everything in ink on a maker's record: confirmed lines and the partner's decisions. */
export function inkOn(world: World, makerId: string): string[] {
  return (recordOf(world, makerId)?.projects ?? []).flatMap((p) => [
    ...p.lines.filter((l) => l.trust === "confirmed").map((l) => l.id),
    ...p.decisions.map((d) => d.id),
  ]);
}

/** What turned to ink on this record since the reader last opened it. */
export function newInkFor(world: World, readerId: string, makerId: string): string[] {
  if (!canSee(world, readerId, makerId)) return [];
  const seen = new Set(personOf(world, readerId)?.seenInk);
  return inkOn(world, makerId).filter((id) => !seen.has(id));
}

/** The newest decision on this record the reader hasn't seen, keep or stop only. A fix is work to do, not news. */
export function newVerdictFor(world: World, readerId: string, makerId: string): Decision | undefined {
  const fresh = new Set(newInkFor(world, readerId, makerId));
  return world.projects
    .flatMap((p) => p.decisions)
    .filter((d) => fresh.has(d.id) && d.choice !== "fix")
    .sort(byTime)
    .at(-1);
}
