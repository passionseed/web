import type { DayPart, Meet, Need, Problem, Project, Request, World } from "../../types";
import { isUp } from "../../problems/hold";
import { broughtBy, tipTargets } from "../../problems/tips";
import { opensFor } from "../../proof";
import { addDays, dayOf, daysBetween } from "../dates";
import { addEvidence, emit, find, mustOwn, newId, plain, refuse, spend, typed, type Handlers } from "../define";
import { lastHandover, openRequestOf, liveProjectOf, stageOf, isLive, trialEnd, trialIsOver, usesOn } from "../select";
import { typedOnly } from "../ours";
import { cleanText } from "../text";
import { emptyToolState } from "../tools";

/** What a tap on the handed-over thing does. */
export type ToolTap =
  | { do: "add"; who: string; what: string[] }
  | { do: "finish"; ticketId: string }
  | { do: "count"; item: string; by: 1 | -1 }
  | { do: "tick"; item: string }
  | { do: "open"; q: string }
  /** One more sheet of the paper version used. */
  | { do: "sheet" };

export interface PartnerActions {
  postProblem: {
    kindId: string;
    title: string;
    days: number[];
    timesPerDay: number;
    minutesEach: number;
    bahtEach: number;
    today: string;
    freeTimes: DayPart[];
    ownWords?: string;
    needs?: Need[];
    /** The tip that led here, if another owner passed one on. */
    tipId?: string;
  };
  takeDown: { problemId: string };
  /** An owner who kept the thing tells one other owner about it. */
  tellOwner: { projectId: string; toId: string };
  /** "Not here": the tip is put away. */
  passTip: { tipId: string };
  /** One exact count per problem per day. 0 is a real answer. */
  markDay: { problemId: string; date: string; times: number };
  answerRequest:
    | { requestId: string; answer: "yes" }
    | { requestId: string; answer: "no"; reason: string }
    | { requestId: string; answer: "otherTime"; meet: Meet };
  answerSketch: { projectId: string; cannotUseId: string; whyId: string; why: string; note?: string };
  agreeTrial: { projectId: string; task: string; startDate: string; days: 1 | 5; line: string };
  logTryDay: { projectId: string; date: string; result: "used" | "stuck" | "notUsed"; note?: string };
  decide: { projectId: string; choice: "keep" | "fix" | "stop"; whyId: string; why: string; note?: string };
  /** Anyone on the project may try the thing. Only the owner's taps count as use. */
  toolTap: { projectId: string; tap: ToolTap };
}

const number = (value: unknown, max: number) => Math.round(Math.min(max, Math.max(0, Number(value) || 0)));

/** Turns an accepted request into a project. Used by the owner's yes and by our team's pass on a new time. */
export function startProject(world: World, request: Request): string {
  const problem = find(world.problems, request.problemId);
  if (problem.state !== "open") refuse("เรื่องนี้มีทีมรับไปแล้ว");
  if (liveProjectOf(world, request.teamId)) refuse("ทีมนี้รับงานอื่นไปแล้ว");
  request.state = "accepted";
  problem.state = "taken";
  for (const other of world.requests) {
    if (other.problemId === problem.id && other.id !== request.id && ["checking", "held", "withPartner"].includes(other.state)) {
      other.state = "declined";
      other.answer = "มีทีมอื่นเริ่มไปก่อนแล้ว ลองดูเรื่องอื่นในย่านนะ";
    }
  }
  const brought = broughtBy(world, find(world.teams, request.teamId), problem);
  const id = newId(world, "pj");
  world.projects.push({
    id, problemId: problem.id, teamId: request.teamId, startedAt: world.now, meet: request.meet,
    sketches: [], handovers: [], tryDays: [], decisions: [], tool: emptyToolState(),
    // A second shop starts from the thing that worked in the first one.
    fromProjectId: brought?.id, draft: brought && lastHandover(brought)?.tool,
  });
  emit(world, {
    kind: "accepted", placeId: problem.placeId, teamId: request.teamId, problemId: problem.id, projectId: id,
    line: `${find(world.teams, request.teamId).name}ได้ทำเรื่องนี้แล้ว`,
  });
  return id;
}

function gatesOpenFor(world: World, teamId: string): Set<string> {
  return new Set(
    world.problems.filter((problem) => problem.needs.length && opensFor(world, teamId, problem).open).map((problem) => problem.id)
  );
}

/** Says so in the town when what a team just did opens a harder place. */
function announceOpened(world: World, project: Project, before: Set<string>): void {
  for (const id of gatesOpenFor(world, project.teamId)) {
    const problem = find(world.problems, id);
    if (before.has(id) || problem.state !== "open") continue;
    emit(world, {
      kind: "gateOpened", placeId: problem.placeId, teamId: project.teamId, problemId: id, projectId: project.id,
      line: `ประตูน้ำเปิดให้${find(world.teams, project.teamId).name}แล้ว`,
    });
  }
}

/** The sign goes up: now, or once our team has read a typed one. */
export function announcePosted(world: World, problem: Problem): void {
  emit(world, { kind: "posted", placeId: problem.placeId, personId: problem.ownerId, problemId: problem.id, line: problem.title });
}

export const partnerHandlers: Handlers<PartnerActions> = {
  postProblem(world, input, by) {
    const owner = find(world.people, by);
    if (owner.role !== "partner" || !owner.placeId) refuse("ต้องเป็นเจ้าของร้านหรือที่ทำงานในย่าน");
    const tip = world.tips.find((item) => item.id === input.tipId && item.toId === by && item.state === "new");
    if (tip) tip.state = "posted";
    const id = newId(world, "pb");
    const problem: Problem = {
      id, ownerId: by, placeId: owner.placeId!, kindId: cleanText(input.kindId, 40) || "other",
      title: plain(input.title, 90) || refuse("เล่าก่อนว่าเรื่องอะไร"),
      days: [...new Set(input.days.filter((day) => day >= 0 && day <= 6))].sort(),
      timesPerDay: number(input.timesPerDay, 999), minutesEach: number(input.minutesEach, 600), bahtEach: number(input.bahtEach, 100_000),
      today: plain(input.today, 120), freeTimes: input.freeTimes.slice(0, 3), ownWords: typed(world, by, input.ownWords, 160),
      marks: [], needs: (input.needs ?? []).slice(0, 3), state: "open", tipId: tip?.id, postedAt: world.now,
    };
    const typedWords = typedOnly([problem.title, problem.today]);
    if (typedWords) problem.hold = { text: typedWords, byId: by, checked: false };
    world.problems.push(problem);
    if (isUp(problem)) announcePosted(world, problem);
    spend(world, 5);
    return id;
  },

  takeDown(world, input, by) {
    const problem = find(world.problems, input.problemId);
    if (problem.ownerId !== by) refuse("ต้องเป็นเจ้าของเรื่องถึงจะเอาลงได้");
    if (problem.state !== "open") refuse("มีทีมทำอยู่ ถ้าจะหยุดให้กด “ไม่ไปต่อเรื่องนี้แล้ว” ในหน้านี้");
    problem.state = "closed";
    problem.takenDown = true;
    for (const request of world.requests) {
      if (request.problemId !== problem.id || !["checking", "held", "withPartner"].includes(request.state)) continue;
      request.state = "closed";
      request.answer = "เจ้าของเรื่องเอาลงแล้ว";
    }
  },

  tellOwner(world, input, by) {
    const project = find(world.projects, input.projectId);
    mustOwn(world, project, by);
    if (stageOf(world, project) !== "kept") refuse("บอกต่อได้เมื่อใช้ต่อแล้ว");
    const target = tipTargets(world, project).find((item) => item.person.id === input.toId) ?? refuse("ตอนนี้บอกร้านนี้ไม่ได้");
    const id = newId(world, "tp");
    world.tips.push({ id, fromId: by, toId: target.person.id, projectId: project.id, at: world.now, state: "new" });
    emit(world, {
      kind: "told", placeId: target.place.id, personId: by, teamId: project.teamId, projectId: project.id,
      line: `${find(world.people, by).nick}เล่าให้${target.person.nick}ฟังว่าของ${find(world.teams, project.teamId).name}ใช้ได้จริง`,
    });
    spend(world, 5);
    return id;
  },

  passTip(world, input, by) {
    const tip = find(world.tips, input.tipId);
    if (tip.toId !== by || tip.state !== "new") refuse("เรื่องนี้ตอบไปแล้ว");
    tip.state = "passed";
  },

  markDay(world, input, by) {
    const problem = find(world.problems, input.problemId);
    if (problem.ownerId !== by) refuse("ต้องเป็นเจ้าของเรื่องถึงจะนับได้");
    if (daysBetween(input.date, world.now) < 0) refuse("ยังไม่ถึงวันนั้นเลย");
    const mark = { date: dayOf(input.date), times: number(input.times, 999) };
    problem.marks = [...problem.marks.filter((item) => item.date !== mark.date), mark].sort((a, b) => a.date.localeCompare(b.date));
  },

  answerRequest(world, input, by) {
    const request = find(world.requests, input.requestId);
    const problem = find(world.problems, request.problemId);
    if (problem.ownerId !== by) refuse("ต้องเป็นเจ้าของเรื่องถึงจะตอบได้");
    if (request.state !== "withPartner") refuse("เรื่องนี้ตอบไปแล้ว");
    spend(world, 5);
    if (input.answer === "yes") return startProject(world, request);
    if (input.answer === "otherTime") {
      request.meet = { date: cleanText(input.meet.date, 10), time: cleanText(input.meet.time, 5) };
      request.ownerOk = true;
      request.state = "checking";
      return request.id;
    }
    request.state = "declined";
    request.answer = plain(input.reason, 100);
    emit(world, { kind: "declined", placeId: problem.placeId, teamId: request.teamId, problemId: problem.id, line: "ครั้งนี้ยังไม่สะดวก" });
  },

  answerSketch(world, input, by) {
    const project = find(world.projects, input.projectId);
    mustOwn(world, project, by);
    if (stageOf(world, project) !== "choosing") refuse("เลือกไปแล้ว");
    const crossed = find(project.sketches, input.cannotUseId);
    const kept = project.sketches.find((sketch) => sketch.id !== crossed.id);
    const problem = find(world.problems, project.problemId);
    project.sketchAnswer = {
      cannotUseId: crossed.id, whyId: cleanText(input.whyId, 40), why: cleanText(input.why, 80), note: typed(world, by, input.note), at: world.now,
    };
    const line = world.evidence.filter((item) => item.projectId === project.id && item.kind === "sketch").at(-1);
    line?.confirmations.push({ byId: by, at: world.now, agrees: true });
    emit(world, { kind: "chose", placeId: problem.placeId, personId: by, projectId: project.id, line: `เลือกแล้ว: ${kept?.label ?? "แบบที่ใช้ได้จริง"}` });
    spend(world, 5);
  },

  agreeTrial(world, input, by) {
    const project = find(world.projects, input.projectId);
    mustOwn(world, project, by);
    if (stageOf(world, project) !== "agree") refuse("ตกลงกันไว้แล้ว");
    const today = dayOf(world.now);
    project.trial = {
      version: lastHandover(project)!.version, task: plain(input.task, 100),
      startDate: input.startDate < today ? today : dayOf(input.startDate), days: input.days === 1 ? 1 : 5, line: plain(input.line, 120),
    };
    const problem = find(world.problems, project.problemId);
    emit(world, { kind: "agreed", placeId: problem.placeId, personId: by, projectId: project.id, line: `จะลองใช้จริง ${project.trial.days} วัน` });
    spend(world, 5);
  },

  logTryDay(world, input, by) {
    const project = find(world.projects, input.projectId);
    mustOwn(world, project, by);
    const date = dayOf(input.date);
    const trial = project.trial;
    if (stageOf(world, project) !== "trying" || !trial) refuse("ยังไม่ได้เริ่มลอง");
    if (date < trial!.startDate || date > trialEnd(project)! || daysBetween(date, world.now) < 0) refuse("วันนี้อยู่นอกช่วงที่ลอง");
    if (project.tryDays.some((day) => day.date === date && day.version === trial!.version)) refuse("วันนี้บอกไปแล้ว");
    const uses = usesOn(project, date);
    project.tryDays.push({ date, version: trial!.version, result: input.result, note: typed(world, by, input.note) });
    const dayNumber = daysBetween(trial!.startDate, date) + 1;
    const said = { used: "ใช้ได้", stuck: "ติดขัด", notUsed: "ไม่ได้ใช้" }[input.result];
    const id = addEvidence(world, {
      projectId: project.id, kind: "try", by: find(world.teams, project.teamId).memberIds,
      what: `ลองใช้จริงวันที่ ${dayNumber}: ${said}${uses ? ` (กดใช้ ${uses} ครั้ง)` : ""}`,
      artifact: { type: "tryDay", date, result: input.result, uses },
      confirmations: [{ byId: by, at: world.now, agrees: true }],
    });
    const problem = find(world.problems, project.problemId);
    emit(world, { kind: input.result === "stuck" ? "stuck" : "used", placeId: problem.placeId, personId: by, projectId: project.id, line: `วันที่ ${dayNumber}: ${said}` });
    return id;
  },

  decide(world, input, by) {
    const project = find(world.projects, input.projectId);
    mustOwn(world, project, by);
    const stage = stageOf(world, project);
    if (!isLive(stage)) refuse("เรื่องนี้จบไปแล้ว");
    if (input.choice !== "stop" && !(stage === "trying" && trialIsOver(world, project))) refuse("ลองให้ครบวันก่อนนะ แล้วค่อยตัดสินใจ");
    const problem = find(world.problems, project.problemId);
    const team = find(world.teams, project.teamId);
    const before = gatesOpenFor(world, team.id);
    const id = newId(world, "d");
    const why = cleanText(input.why, 100) || refuse("บอกเหตุผลสักข้อ");
    project.decisions.push({ id, projectId: project.id, byId: by, at: world.now, choice: input.choice, whyId: cleanText(input.whyId, 40), why, note: typed(world, by, input.note) });
    const said = { keep: "ใช้ต่อ", fix: "ขอให้แก้", stop: "หยุดไว้แค่นี้" }[input.choice];
    addEvidence(world, {
      projectId: project.id, kind: "decision", by: team.memberIds, what: `${find(world.people, by).nick}ตัดสินใจ: ${said} เพราะ${why}`,
      artifact: { type: "decision", decisionId: id }, confirmations: [{ byId: by, at: world.now, agrees: true }],
    });
    if (input.choice !== "fix") problem.state = "closed";
    emit(world, {
      kind: input.choice === "keep" ? "kept" : input.choice === "fix" ? "wantsFix" : "stopped",
      placeId: problem.placeId, personId: by, teamId: team.id, projectId: project.id, line: `${said} เพราะ${why}`,
    });
    announceOpened(world, project, before);
    spend(world, 5);
    return id;
  },

  toolTap(world, input, by) {
    const project = find(world.projects, input.projectId);
    const problem = find(world.problems, project.problemId);
    const tool = lastHandover(project)?.tool ?? refuse("ยังไม่มีของให้ลอง");
    if (problem.ownerId !== by && !find(world.teams, project.teamId).memberIds.includes(by)) refuse("ของนี้ให้เจ้าของใช้");
    // Makers may look, but only the owner's own use is real use, so only that is kept.
    if (problem.ownerId !== by) return;
    const state = project.tool;
    const today = dayOf(world.now);
    const { tap } = input;
    if (tap.do === "add" && tool.kind === "board") {
      const what = tap.what.filter((item) => tool.what.includes(item)).slice(0, 8);
      if (!what.length) refuse("เลือกอย่างน้อยหนึ่งอย่างก่อน");
      // Keep a busy day whole. Only finished ones from the past make room.
      if (state.tickets.length >= 200) state.tickets = state.tickets.filter((ticket) => !ticket.doneAt || dayOf(ticket.doneAt) === today);
      if (state.tickets.length >= 400) refuse("คิวเต็มแล้ว กดเสร็จที่ทำไปแล้วก่อนนะ");
      state.tickets = [...state.tickets, { id: newId(world, "t"), who: tool.who.includes(tap.who) ? tap.who : "", what, at: world.now }];
    } else if (tap.do === "finish" && tool.kind === "board") {
      const ticket = find(state.tickets, tap.ticketId);
      if (ticket.doneAt) return;
      ticket.doneAt = world.now;
    } else if (tap.do === "count" && tool.kind === "counter" && tool.items.includes(tap.item)) {
      const day = (state.counts[today] ??= {});
      day[tap.item] = Math.max(0, (day[tap.item] ?? 0) + (tap.by === -1 ? -1 : 1));
    } else if (tap.do === "tick" && tool.kind === "rounds" && tool.items.includes(tap.item)) {
      const day = (state.done[today] ??= {});
      if (day[tap.item]) delete day[tap.item];
      else day[tap.item] = world.now;
    } else if (tap.do === "sheet" && tool.paper) {
      // Paper can't count itself, so the owner says when one is used.
    } else if (tap.do === "open" && tool.kind === "answers" && tool.pairs.some((pair) => pair.q === tap.q)) {
      state.opened[tap.q] = (state.opened[tap.q] ?? 0) + 1;
    } else {
      return;
    }
    state.uses[today] = (state.uses[today] ?? 0) + 1;
  },
};

/** An owner who hasn't answered by the day itself isn't free. Nobody asks twice. */
export function letLapse(world: World): void {
  for (const request of world.requests) {
    if (request.state !== "withPartner" || request.meet.date >= dayOf(world.now)) continue;
    request.state = "declined";
    request.answer = "เลยวันที่ขอไว้แล้ว แปลว่ายังไม่สะดวก ไม่ต้องตามนะ";
  }
}

/** The next few days an owner said they're free, for a team to pick from. */
export function meetChoices(world: World, problem: Problem): Meet[] {
  const times: Record<DayPart, string> = { morning: "09:30", afternoon: "14:30", evening: "17:30" };
  return [1, 2, 3].map((ahead, index) => ({
    date: addDays(dayOf(world.now), ahead),
    time: times[problem.freeTimes[index % Math.max(1, problem.freeTimes.length)] ?? "afternoon"],
  }));
}

/** Whether a team has asked for this problem and is still waiting. */
export function askedBy(world: World, teamId: string, problemId: string): boolean {
  return openRequestOf(world, teamId)?.problemId === problemId;
}
