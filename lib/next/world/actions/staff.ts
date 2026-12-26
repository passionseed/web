import type { Words, World } from "../../types";
import { emit, find, mustCheck, newId, plain, refuse, spend, type Handlers } from "../define";
import { dayOf } from "../dates";
import { cleanText } from "../text";
import { handoverArrives, sketchesArrive } from "./maker";
import { announcePosted, startProject } from "./partner";

/** Where some typed words live, so our team can pass or hide exactly those. */
export type WordsRef =
  | { in: "problem"; id: string }
  | { in: "title"; id: string }
  | { in: "request"; id: string; field: "guess" | "why" }
  | { in: "sketchAnswer"; projectId: string }
  | { in: "tryDay"; projectId: string; date: string }
  | { in: "decision"; projectId: string; id: string }
  | { in: "sketches"; projectId: string }
  | { in: "handover"; projectId: string }
  | { in: "learned"; evidenceId: string }
  /** Reflections are only ever added, so their place in the list never changes. */
  | { in: "reflection"; evidenceId: string; index: number }
  | { in: "confirmation"; evidenceId: string; byId: string };

export interface StaffActions {
  /** The check before any contact: place, time, who goes, and that parents know. */
  checkRequest: { requestId: string; items: Record<string, boolean>; answer: "pass" | "hold"; note?: string };
  checkWords: { ref: WordsRef; answer: "pass" | "hide" };
  /** A mentor's question, asked in the team's space where everyone can read it. */
  askTeam: { projectId: string; text: string };
  answerInquiry: { inquiryId: string };
}

export function wordsAt(world: World, ref: WordsRef): Words | undefined {
  switch (ref.in) {
    case "problem": return find(world.problems, ref.id).ownWords;
    case "title": return find(world.problems, ref.id).hold;
    case "request": return find(world.requests, ref.id)[ref.field];
    case "sketchAnswer": return find(world.projects, ref.projectId).sketchAnswer?.note;
    case "tryDay": return find(world.projects, ref.projectId).tryDays.filter((day) => day.date === ref.date).at(-1)?.note;
    case "decision": return find(find(world.projects, ref.projectId).decisions, ref.id).note;
    case "sketches": return find(world.projects, ref.projectId).sketchWords;
    case "handover": return find(world.projects, ref.projectId).handovers.at(-1)?.words;
    case "learned": return find(world.evidence, ref.evidenceId).learned;
    case "reflection": return find(world.evidence, ref.evidenceId).reflections[ref.index];
    case "confirmation": return find(world.evidence, ref.evidenceId).confirmations.filter((item) => item.byId === ref.byId).at(-1)?.words;
  }
}

export interface Unread {
  ref: WordsRef;
  words: Words;
  placeId?: string;
}

/** Every typed line still waiting to be read. Requests are read as a whole in checkRequest, so they're left out. */
export function unreadWords(world: World): Unread[] {
  const list: { ref: WordsRef; words?: Words; placeId?: string }[] = [];
  const placeOfProject = (projectId: string) =>
    world.problems.find((problem) => problem.id === world.projects.find((project) => project.id === projectId)?.problemId)?.placeId;
  for (const problem of world.problems) {
    if (problem.takenDown) continue;
    list.push({ ref: { in: "title", id: problem.id }, words: problem.hold, placeId: problem.placeId });
    list.push({ ref: { in: "problem", id: problem.id }, words: problem.ownWords, placeId: problem.placeId });
  }
  for (const project of world.projects) {
    const placeId = placeOfProject(project.id);
    list.push({ ref: { in: "sketches", projectId: project.id }, words: project.sketchWords, placeId });
    list.push({ ref: { in: "handover", projectId: project.id }, words: project.handovers.at(-1)?.words, placeId });
    list.push({ ref: { in: "sketchAnswer", projectId: project.id }, words: project.sketchAnswer?.note, placeId });
    for (const day of project.tryDays) list.push({ ref: { in: "tryDay", projectId: project.id, date: day.date }, words: day.note, placeId });
    for (const decision of project.decisions) list.push({ ref: { in: "decision", projectId: project.id, id: decision.id }, words: decision.note, placeId });
  }
  for (const line of world.evidence) {
    const placeId = placeOfProject(line.projectId);
    list.push({ ref: { in: "learned", evidenceId: line.id }, words: line.learned, placeId });
    line.reflections.forEach((words, index) => list.push({ ref: { in: "reflection", evidenceId: line.id, index }, words, placeId }));
    for (const item of line.confirmations) list.push({ ref: { in: "confirmation", evidenceId: line.id, byId: item.byId }, words: item.words, placeId });
  }
  return list.filter((item): item is Unread => Boolean(item.words && !item.words.checked && !item.words.hidden));
}

export const staffHandlers: Handlers<StaffActions> = {
  checkRequest(world, input, by) {
    mustCheck(world, by);
    const request = find(world.requests, input.requestId);
    if (request.state !== "checking") refuse("เรื่องนี้ตรวจไปแล้ว");
    const items = Object.fromEntries(Object.entries(input.items).slice(0, 8).map(([key, value]) => [key, Boolean(value)]));
    const pass = input.answer === "pass";
    if (pass && (!Object.keys(items).length || Object.values(items).some((value) => !value))) refuse("ยังตรวจไม่ครบทุกข้อ");
    if (pass && request.meet.date < dayOf(world.now)) refuse("วันนัดผ่านไปแล้ว กดยังไม่ผ่าน แล้วให้ทีมเลือกวันใหม่");
    request.check = { byId: by, at: world.now, items, note: cleanText(input.note, 140) || undefined };
    spend(world, 5);
    if (!pass) {
      request.state = "held";
      return;
    }
    request.guess.checked = true;
    if (request.why) request.why.checked = true;
    const problem = find(world.problems, request.problemId);
    emit(world, { kind: "checked", placeId: problem.placeId, personId: by, teamId: request.teamId, problemId: problem.id, line: "ทีมงานตรวจให้แล้ว" });
    if (request.ownerOk) return startProject(world, request);
    request.state = "withPartner";
  },

  checkWords(world, input, by) {
    mustCheck(world, by);
    const words = wordsAt(world, input.ref) ?? refuse("ไม่มีข้อความนี้แล้ว");
    if (words.checked || words.hidden) refuse("อ่านไปแล้ว");
    if (input.answer === "pass") {
      words.checked = true;
      if (input.ref.in === "title") announcePosted(world, find(world.problems, input.ref.id));
    }
    else words.hidden = true;
    if (input.ref.in !== "sketches" && input.ref.in !== "handover") return;

    // Words on a sketch or a thing hold the whole piece: it arrives now, or goes back to the team.
    const project = find(world.projects, input.ref.projectId);
    if (input.answer === "pass") {
      if (input.ref.in === "sketches") sketchesArrive(world, project);
      else handoverArrives(world, project);
      return;
    }
    if (input.ref.in === "sketches") {
      project.sketches = [];
      project.sketchWords = undefined;
    } else {
      project.handovers.pop();
    }
    find(world.teams, project.teamId).notes.push({ id: newId(world, "n"), byId: by, at: world.now, text: "ลองเปลี่ยนคำที่เขียนเองอีกนิดก่อนส่งนะ ถ้าไม่แน่ใจถามพี่ได้" });
  },

  askTeam(world, input, by) {
    const project = find(world.projects, input.projectId);
    if (find(world.people, by).role !== "mentor") refuse("ต้องเป็นพี่เลี้ยงถึงจะถามได้");
    const text = plain(input.text, 160) || refuse("เขียนคำถามก่อนนะ");
    const id = newId(world, "q");
    world.questions.push({ id, projectId: project.id, byId: by, at: world.now, text });
    emit(world, { kind: "mentorAsked", personId: by, teamId: project.teamId, projectId: project.id, line: text });
    return id;
  },

  answerInquiry(world, input, by) {
    mustCheck(world, by);
    find(world.inquiries, input.inquiryId).state = "answered";
  },
};
