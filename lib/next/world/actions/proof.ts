import { canSee, inkOn } from "../../proof";
import { emit, find, newId, plain, refuse, typed, type Handlers } from "../define";

/** Owned by the proof lead. */
export interface ProofActions {
  /** Someone opened a maker's record: what is in ink there now is no longer news to them. */
  sawRecord: { makerId: string };
  /** The partner turns a line to ink. A teammate or mentor only backs up who did it. */
  confirmEvidence: { evidenceId: string; agrees: boolean; words?: string };
  /** "If I did it again". The maker's own view, never proof. */
  addReflection: { evidenceId: string; text: string };
  askToShare: { makerId: string };
  answerShare: { makerId: string; allow: boolean };
  /** Goes to our team's queue, never to the maker. */
  askTeamAbout: { makerId: string; question: string };
}

export const proofHandlers: Handlers<ProofActions> = {
  sawRecord(world, input, by) {
    if (!canSee(world, by, input.makerId)) refuse("หน้านี้ยังไม่เปิดให้ดู");
    const reader = find(world.people, by);
    reader.seenInk = [...new Set([...(reader.seenInk ?? []), ...inkOn(world, input.makerId)])];
  },

  confirmEvidence(world, input, by) {
    const line = find(world.evidence, input.evidenceId);
    const project = find(world.projects, line.projectId);
    const problem = find(world.problems, project.problemId);
    const team = find(world.teams, project.teamId);
    const isPartner = problem.ownerId === by;
    if (!isPartner && !team.memberIds.includes(by) && team.mentorId !== by) refuse("ต้องอยู่ในงานนี้ถึงจะยืนยันได้");
    if (line.confirmations.some((item) => item.byId === by)) refuse("ตอบข้อนี้ไปแล้ว");
    line.confirmations.push({ byId: by, at: world.now, agrees: Boolean(input.agrees), words: typed(world, by, input.words) });
    if (isPartner && input.agrees) emit(world, { kind: "confirmed", placeId: problem.placeId, personId: by, teamId: team.id, projectId: project.id, line: "ยืนยันว่าเกิดขึ้นจริง" });
  },

  addReflection(world, input, by) {
    const line = find(world.evidence, input.evidenceId);
    if (!line.by.includes(by)) refuse("เขียนได้เฉพาะเรื่องที่ตัวเองทำ");
    const words = typed(world, by, input.text, 200) ?? refuse("เขียนอะไรสักหน่อยก่อนนะ");
    line.reflections.push({ ...words, at: world.now });
  },

  askToShare(world, input, by) {
    const maker = find(world.people, input.makerId);
    if (maker.id !== by) refuse("ขอแทนคนอื่นไม่ได้");
    if (!maker.parentId) refuse("ต้องมีผู้ปกครองในระบบก่อน");
    maker.sharing = "asked";
  },

  answerShare(world, input, by) {
    const maker = find(world.people, input.makerId);
    if (maker.parentId !== by) refuse("ต้องเป็นผู้ปกครองของคนนี้");
    maker.sharing = input.allow ? "shared" : "private";
    if (input.allow) emit(world, { kind: "shared", personId: maker.id, teamId: maker.teamId, line: `ผลงานของ${maker.nick}เปิดให้ดูได้แล้ว` });
  },

  askTeamAbout(world, input, by) {
    const id = newId(world, "iq");
    world.inquiries.push({ id, visitorId: by, makerId: find(world.people, input.makerId).id, question: plain(input.question, 200) || refuse("เขียนคำถามก่อนนะ"), at: world.now, state: "withStaff" });
    return id;
  },
};
