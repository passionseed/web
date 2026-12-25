import type { Meet, Sketch, Stroke, Tool } from "../../types";
import { opensFor } from "../../proof";
import { addEvidence, emit, find, mustBeMaker, newId, plain, refuse, spend, typed, type Handlers } from "../define";
import { cleanTool } from "../tools";
import { liveProjectOf, nicksOf, openRequestOf, personOf, placeOf, stageOf } from "../select";
import { cleanText } from "../text";

export interface MakerActions {
  /** A team asks to take a problem. Our team reads it before the owner does. Sending again replaces a held one. */
  askForProblem: { problemId: string; guess: string; whyId: string; whyLine: string; why?: string; ask: "talk10" | "watch20"; meet: Meet };
  withdrawRequest: { requestId: string };
  /** `asked` and `heard` are our own words from the list; `learned` is typed. */
  logTalk: { projectId: string; who: string[]; asked: string[]; heard: string[]; learned?: string; sample?: boolean };
  logVisit: { projectId: string; who: string[]; label: string; count: number; minutes: number; learned?: string; sample?: boolean };
  setPromise: { projectId: string; promise: string };
  shareSketches: { projectId: string; two: { label: string; strokes: Stroke[]; form?: "screen" | "paper" }[]; sample?: boolean };
  saveDraft: { projectId: string; tool: Tool };
  handOver: { projectId: string; who: string[]; whatToTry: string; changed?: string };
  addNote: { teamId: string; text: string };
  answerMentor: { questionId: string; text: string; changedPlan: boolean };
}

/** Nobody goes to meet an adult alone. */
function together(world: Parameters<Handlers<MakerActions>["logTalk"]>[0], teamId: string, who: string[], by: string): string[] {
  const went = whoDid(world, teamId, who, by);
  return went.length >= 2 ? went : refuse("ต้องไปอย่างน้อยสองคนนะ เลือกเพื่อนไปด้วย");
}

/** Only people who are really in the team can be written down as having done something. */
function whoDid(world: Parameters<Handlers<MakerActions>["logTalk"]>[0], teamId: string, who: string[], by: string): string[] {
  const members = find(world.teams, teamId).memberIds;
  const did = [...new Set(who)].filter((id) => members.includes(id));
  return did.length ? did : [by];
}

function cleanStrokes(strokes: Stroke[]): Stroke[] {
  return strokes.slice(0, 60).map((stroke) => ({
    width: Math.min(12, Math.max(1, Number(stroke.width) || 3)),
    points: stroke.points.slice(0, 400).map((value) => Math.round(Math.min(300, Math.max(0, Number(value) || 0)))),
  }));
}

export const makerHandlers: Handlers<MakerActions> = {
  askForProblem(world, input, by) {
    const problem = find(world.problems, input.problemId);
    const team = world.teams.find((item) => item.memberIds.includes(by)) ?? refuse("ต้องมีทีมก่อนนะ");
    if (problem.state !== "open") refuse("เรื่องนี้มีทีมรับไปแล้ว");
    if (liveProjectOf(world, team.id)) refuse("ทีมยังมีงานที่ค้างอยู่ ทำให้จบก่อนนะ");
    const waiting = openRequestOf(world, team.id);
    if (waiting && !(waiting.state === "held" && waiting.problemId === problem.id)) refuse("ทีมขอไว้แล้วเรื่องหนึ่ง รอคำตอบก่อนนะ");
    if (!opensFor(world, team.id, problem).open) refuse("เรื่องนี้ยังไม่เปิดให้ทีมนี้");
    const guess = typed(world, by, input.guess) ?? refuse("เขียนที่เดาไว้ก่อนสักบรรทัด");
    if (!input.meet?.date || !input.meet.time) refuse("เลือกวันกับเวลาที่จะไปก่อนนะ");
    if (waiting) waiting.state = "closed";
    const id = newId(world, "rq");
    world.requests.push({
      id, problemId: problem.id, teamId: team.id, guess, whyId: cleanText(input.whyId, 40), whyLine: cleanText(input.whyLine, 80),
      why: typed(world, by, input.why), ask: input.ask === "watch20" ? "watch20" : "talk10",
      meet: { date: cleanText(input.meet.date, 10), time: cleanText(input.meet.time, 5) }, sentAt: world.now, state: "checking",
    });
    emit(world, { kind: "asked", placeId: problem.placeId, teamId: team.id, problemId: problem.id, line: `${team.name}ขอทำเรื่องนี้` });
    spend(world, 5);
    return id;
  },

  withdrawRequest(world, input, by) {
    const request = find(world.requests, input.requestId);
    if (!find(world.teams, request.teamId).memberIds.includes(by)) refuse("ต้องเป็นคนในทีมนี้ถึงจะทำได้");
    if (!["checking", "held", "withPartner"].includes(request.state)) refuse("เรื่องนี้ตอบไปแล้ว");
    request.state = "closed";
  },

  logTalk(world, input, by) {
    const project = find(world.projects, input.projectId);
    mustBeMaker(world, project, by);
    if (stageOf(world, project) !== "talk") refuse("จดไว้แล้ว");
    const heard = input.heard.map((line) => cleanText(line, 80)).filter(Boolean).slice(0, 4);
    if (!heard.length) refuse("เลือกอย่างน้อยหนึ่งอย่างที่ได้ยิน");
    const problem = find(world.problems, project.problemId);
    const who = together(world, project.teamId, input.who, by);
    const id = addEvidence(world, {
      projectId: project.id, kind: "talk", by: who, sample: input.sample,
      what: `คุยกับ${personOf(world, problem.ownerId)?.nick ?? "เจ้าของเรื่อง"} เขาเล่าว่า ${heard.join(" · ")}`,
      learned: typed(world, by, input.learned, 160),
    });
    emit(world, { kind: "talked", placeId: problem.placeId, teamId: project.teamId, projectId: project.id, line: `${nicksOf(world, who)}ไปนั่งคุยมาแล้ว` });
    spend(world, 8);
    return id;
  },

  logVisit(world, input, by) {
    const project = find(world.projects, input.projectId);
    mustBeMaker(world, project, by);
    if (stageOf(world, project) !== "visit") refuse("จดไว้แล้ว");
    const count = Math.round(Math.min(500, Math.max(0, Number(input.count) || 0)));
    const minutes = Math.round(Math.min(240, Math.max(1, Number(input.minutes) || 20)));
    const label = cleanText(input.label, 40) || "ครั้ง";
    const problem = find(world.problems, project.problemId);
    const team = find(world.teams, project.teamId);
    const who = together(world, project.teamId, input.who, by);
    const id = addEvidence(world, {
      projectId: project.id, kind: "visit", by: who, adultId: team.mentorId, sample: input.sample,
      what: `ไปยืนดู ${minutes} นาที นับได้ ${count} ครั้ง: ${label}`,
      learned: typed(world, by, input.learned, 160),
      artifact: { type: "count", label, count, minutes },
    });
    emit(world, { kind: "visited", placeId: problem.placeId, teamId: team.id, projectId: project.id, line: `${team.name}มาดูที่${placeOf(world, problem.placeId)?.name ?? "ร้าน"}` });
    spend(world, 15);
    return id;
  },

  setPromise(world, input, by) {
    const project = find(world.projects, input.projectId);
    mustBeMaker(world, project, by);
    project.promise = plain(input.promise, 120) || undefined;
  },

  shareSketches(world, input, by) {
    const project = find(world.projects, input.projectId);
    mustBeMaker(world, project, by);
    if (stageOf(world, project) !== "sketch") refuse("ส่งแบบไปแล้ว");
    const two = input.two.slice(0, 2).map((sketch): Sketch => ({
      id: newId(world, "sk"), label: plain(sketch.label, 40), strokes: cleanStrokes(sketch.strokes), byId: by, form: sketch.form === "paper" ? "paper" : "screen",
    }));
    if (two.length < 2 || two.some((sketch) => !sketch.strokes.length)) refuse("ต้องมีสองแบบ เขาจะได้เลือก");
    project.sketches = two;
    const id = addEvidence(world, {
      projectId: project.id, kind: "sketch", by: [by], sample: input.sample, what: "วาดสองแบบไปให้เลือก",
      artifact: { type: "sketches", sketchIds: two.map((sketch) => sketch.id) },
    });
    const problem = find(world.problems, project.problemId);
    emit(world, { kind: "sketched", placeId: problem.placeId, teamId: project.teamId, projectId: project.id, line: "มีสองแบบให้เลือก" });
    spend(world, 10);
    return id;
  },

  saveDraft(world, input, by) {
    const project = find(world.projects, input.projectId);
    mustBeMaker(world, project, by);
    project.draft = cleanTool(input.tool);
  },

  handOver(world, input, by) {
    const project = find(world.projects, input.projectId);
    mustBeMaker(world, project, by);
    const stage = stageOf(world, project);
    if (stage !== "build" && stage !== "fixing") refuse("ยังไม่ถึงตอนส่งของ");
    const tool = project.draft ?? refuse("ยังไม่มีของให้ส่ง");
    const whatToTry = plain(input.whatToTry, 100) || refuse("บอกเขาหน่อยว่าให้ลองทำอะไร");
    const problem = find(world.problems, project.problemId);
    const team = find(world.teams, project.teamId);
    const version = project.handovers.length + 1;
    const who = whoDid(world, project.teamId, input.who, by);
    project.handovers.push({ version, at: world.now, byId: by, tool: cleanTool(tool), whatToTry });
    const changed = plain(input.changed, 100);
    const id = addEvidence(world, {
      projectId: project.id, kind: stage === "fixing" ? "fix" : "build", by: who,
      what: stage === "fixing" ? `แก้แล้วส่งใหม่: ${changed || tool.title}` : `ทำ “${tool.title}” แล้วเอาไปให้ลอง`,
      artifact: { type: "handover", version },
      answers: stage === "fixing"
        ? world.evidence.filter((line) => line.projectId === project.id && line.kind === "decision").at(-1)?.id
        : undefined,
    });
    emit(world, {
      kind: stage === "fixing" ? "fixed" : "handedOver", placeId: problem.placeId, teamId: team.id, projectId: project.id,
      line: stage === "fixing" ? `${team.name}แก้ให้แล้ว` : `${team.name}เอาของมาส่ง`,
    });
    spend(world, 20);
    return id;
  },

  addNote(world, input, by) {
    const team = find(world.teams, input.teamId);
    if (!team.memberIds.includes(by) && team.mentorId !== by) refuse("ต้องเป็นคนในทีมนี้ถึงจะเขียนได้");
    const text = plain(input.text, 200) || refuse("เขียนอะไรสักหน่อยก่อนนะ");
    const id = newId(world, "n");
    team.notes.push({ id, byId: by, at: world.now, text });
    return id;
  },

  answerMentor(world, input, by) {
    const question = find(world.questions, input.questionId);
    const project = find(world.projects, question.projectId);
    mustBeMaker(world, project, by);
    if (question.answer) refuse("ตอบไปแล้ว");
    const text = plain(input.text, 200) || refuse("เขียนคำตอบก่อนนะ");
    question.answer = { byId: by, at: world.now, text, changedPlan: Boolean(input.changedPlan) };
    emit(world, { kind: "teamAnswered", teamId: project.teamId, projectId: project.id, line: input.changedPlan ? "ทีมเปลี่ยนแผนเพราะคำถามนี้" : "ทีมตอบคำถามแล้ว" });
  },
};
