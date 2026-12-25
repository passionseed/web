import { newInkFor, newVerdictFor } from "../../proof";
import { CHOICES } from "../../proof/copy";
import type { Person, Waiting, World } from "../../types";
import { nickOf } from "../select";

/** Owned by the proof lead. A child asking comes first, then news on the child's record. */
export function waitingForParent(world: World, me: Person): Waiting[] {
  const list: Waiting[] = [];
  const base = { href: "/next/parent", placeId: me.placeId };
  for (const child of world.people.filter((person) => person.parentId === me.id)) {
    if (child.sharing === "asked") {
      list.push({ id: `share-${child.id}`, line: `${child.nick}ขอเปิดผลงานให้มหาวิทยาลัยดู`, button: "อ่านก่อน", ...base, fromId: child.id, since: world.now });
    }
    const verdict = newVerdictFor(world, me.id, child.id);
    if (verdict) {
      list.push({ id: `news-${verdict.id}`, line: `${nickOf(world, verdict.byId)}${CHOICES[verdict.choice]}แล้ว ดูสัปดาห์นี้ของ${child.nick}`, button: "ไปดู", ...base, fromId: child.id, since: verdict.at });
    } else if (newInkFor(world, me.id, child.id).length) {
      // Idle on purpose: worth a look, but nobody is held up by it.
      list.push({ id: `open-news-${child.id}`, line: `มีเรื่องใหม่ในผลงานของ${child.nick}`, button: "ไปดู", ...base, fromId: child.id, since: world.now });
    }
  }
  return list;
}
