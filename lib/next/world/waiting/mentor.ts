import type { Person, Waiting, World } from "../../types";
import { unreadWords } from "../actions/staff";
import { teamOf } from "../select";

/** Owned by the partner lead (the check) after the first push. */
export function waitingForMentor(world: World, me: Person): Waiting[] {
  if (!me.canCheck) return [];
  const list: Waiting[] = world.requests
    .filter((request) => request.state === "checking")
    .map((request) => ({ id: request.id, line: `${teamOf(world, request.teamId)?.name}ขอไปหาเจ้าของเรื่อง`, button: "ตรวจก่อนไป", href: "/next/problems/check", fromId: teamOf(world, request.teamId)?.memberIds[0], since: request.sentAt }));
  const unread = unreadWords(world);
  if (unread.length) list.push({ id: `words-${unread.length}`, line: `มีข้อความรออ่าน ${unread.length} ข้อ`, button: "ไปอ่าน", href: "/next/problems/check", since: world.now });
  return list;
}
