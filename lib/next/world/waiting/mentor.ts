import type { Person, Waiting, World } from "../../types";
import { unreadWords } from "../actions/staff";
import { nickOf, stageOf, teamOf } from "../select";

const CHECK = "/next/problems/check";

/** Owned by the partner lead (the check). What holds somebody up comes first; notes that can wait come last. */
export function waitingForMentor(world: World, me: Person): Waiting[] {
  if (!me.canCheck) return [];
  const unread = unreadWords(world);
  const list: Waiting[] = [];
  for (const { ref, words, placeId } of unread) {
    if (ref.in === "title") list.push({ id: `hold-${ref.id}`, line: `${nickOf(world, words.byId)}เขียนเรื่องใหม่มา`, button: "อ่านก่อนขึ้นป้าย", href: CHECK, placeId, fromId: words.byId, since: world.now });
  }
  for (const request of world.requests.filter((item) => item.state === "checking")) {
    const team = teamOf(world, request.teamId);
    list.push({ id: request.id, line: `${team?.name}ขอไปหาเจ้าของเรื่อง`, button: "ตรวจก่อนไป", href: CHECK, fromId: team?.memberIds[0], since: request.sentAt });
  }
  // A team is held up until these are read.
  for (const project of world.projects.filter((item) => stageOf(world, item) === "checking")) {
    list.push({ id: `piece-${project.id}-${project.handovers.length}`, line: `${teamOf(world, project.teamId)?.name}เขียนเองบางคำ รออ่านก่อนส่ง`, button: "ไปอ่าน", href: CHECK, since: project.handovers.at(-1)?.at ?? project.startedAt });
  }
  for (const inquiry of world.inquiries.filter((item) => item.state === "withStaff")) {
    list.push({ id: `inquiry-${inquiry.id}`, line: `${nickOf(world, inquiry.visitorId)}ถามถึง${nickOf(world, inquiry.makerId)}`, button: "ดูคำถาม", href: CHECK, fromId: inquiry.visitorId, since: inquiry.at });
  }
  const notes = unread.filter(({ ref }) => !["title", "sketches", "handover"].includes(ref.in)).length;
  if (notes) list.push({ id: `words-${notes}`, line: `มี ${notes} ข้อความรออ่าน`, button: "ไปอ่าน", href: CHECK, since: world.now });
  return list;
}
