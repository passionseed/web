import { canSee, newInkFor } from "../../proof";
import type { Person, Waiting, World } from "../../types";

/** Owned by the proof lead. Someone's record has just been opened to them. */
export function waitingForVisitor(world: World, me: Person): Waiting[] {
  const unread = world.people.filter((person) => canSee(world, me.id, person.id) && newInkFor(world, me.id, person.id).length);
  return unread.map((maker) => ({
    id: `record-${maker.id}`, line: `ผลงานของ${maker.nick}เปิดให้ดูแล้ว`, button: "ไปอ่าน", href: `/next/people/${maker.id}`, fromId: maker.id, since: world.now,
  }));
}
