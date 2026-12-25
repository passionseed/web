import type { Person, Waiting, World } from "../../types";
import { unreadWords } from "../actions/staff";
import { stageOf, teamOf } from "../select";

/** Owned by the partner lead (the check) after the first push. */
export function waitingForMentor(world: World, me: Person): Waiting[] {
  if (!me.canCheck) return [];
  const list: Waiting[] = world.requests
    .filter((request) => request.state === "checking")
    .map((request) => ({ id: request.id, line: `${teamOf(world, request.teamId)?.name}ขอไปหาเจ้าของเรื่อง`, button: "ตรวจก่อนไป", href: "/next/problems/check", fromId: teamOf(world, request.teamId)?.memberIds[0], since: request.sentAt }));
  // A team is held up until these are read, so they come before the rest.
  for (const project of world.projects) {
    if (stageOf(world, project) !== "checking") continue;
    list.push({ id: `piece-${project.id}-${project.handovers.length}`, line: `${teamOf(world, project.teamId)?.name}เขียนเองบางคำ รออ่านก่อนส่ง`, button: "ไปอ่าน", href: "/next/problems/check", since: project.handovers.at(-1)?.at ?? project.startedAt });
  }
  const unread = unreadWords(world);
  if (unread.length) list.push({ id: `words-${unread.length}`, line: `มี ${unread.length} ข้อความรออ่าน`, button: "ไปอ่าน", href: "/next/problems/check", since: world.now });
  return list;
}
