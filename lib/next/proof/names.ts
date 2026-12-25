import type { World } from "../types";
import { personOf } from "../world/select";
import { namesWords } from "./copy";
import { canSee } from "./record";

/**
 * People's nicknames as this reader may see them. A visitor may read one maker because
 * that maker's parent said yes; the teammates beside them didn't, so they stay "เพื่อนในทีม".
 */
export function namesFor(world: World, viewerId: string, ids: string[], two?: "กับ" | "และ"): string {
  const visitor = personOf(world, viewerId)?.role === "visitor";
  const people = ids.flatMap((id) => personOf(world, id) ?? []);
  const hidden = visitor ? people.filter((p) => p.role === "maker" && !canSee(world, viewerId, p.id)) : [];
  const names = people.filter((p) => !hidden.includes(p)).map((p) => p.nick);
  if (hidden.length === 1) names.push("เพื่อนในทีม");
  if (hidden.length > 1) names.push(`เพื่อนในทีม ${hidden.length} คน`);
  return namesWords(names, two);
}
