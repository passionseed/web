import { canSee, inkOn, newInkFor } from "../../proof";
import type { Person, Waiting, World } from "../../types";

/** Owned by the proof lead. A record just opened to them comes first; a known one that grew can wait. */
export function waitingForVisitor(world: World, me: Person): Waiting[] {
  const list = world.people.flatMap((maker) => {
    const fresh = canSee(world, me.id, maker.id) ? newInkFor(world, me.id, maker.id).length : 0;
    if (!fresh) return [];
    const base = { button: "ไปอ่าน", href: `/next/people/${maker.id}`, fromId: maker.id, since: world.now };
    return fresh === inkOn(world, maker.id).length
      ? [{ id: `record-${maker.id}`, line: `ผลงานของ${maker.nick}เปิดให้ดูแล้ว`, ...base }]
      : [{ id: `open-news-${maker.id}`, line: `มีเรื่องใหม่ในผลงานของ${maker.nick}`, ...base }];
  });
  return list.sort((a, b) => Number(b.id.startsWith("record-")) - Number(a.id.startsWith("record-")));
}
