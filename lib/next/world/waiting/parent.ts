import type { Person, Waiting, World } from "../../types";

/** Owned by the proof lead after the first push. */
export function waitingForParent(world: World, me: Person): Waiting[] {
  return world.people
    .filter((person) => person.parentId === me.id && person.sharing === "asked")
    .map((child) => ({ id: `share-${child.id}`, line: `${child.nick}ขอเปิดผลงานให้คนอื่นดู`, button: "ดูก่อน", href: "/next/parent", placeId: me.placeId, fromId: child.id, since: world.now }));
}
