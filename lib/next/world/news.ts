import type { Moment, TownEvent, TownEventKind, World } from "../types";
import { nickOf, ownerOf, problemOf, projectOf, teamOf } from "./select";

/** What's worth telling the rest of the town, the biggest first. */
const WORTH: readonly TownEventKind[] = ["kept", "stopped", "wantsFix", "handedOver", "fixed", "posted", "accepted", "sketched", "stuck", "used"];

/** One event as someone in the town would tell it: who did what for whom. */
export function tellEvent(world: World, event: TownEvent): string | null {
  const project = projectOf(world, event.projectId);
  const team = teamOf(world, event.teamId ?? project?.teamId)?.name ?? "";
  const owner = (project && ownerOf(world, project)?.nick) ?? nickOf(world, problemOf(world, event.problemId)?.ownerId);
  if (!owner) return null;
  switch (event.kind) {
    case "kept": return `ของที่${team}ทำ ${owner}จะใช้ต่อ`;
    case "stopped": return `${owner}กับ${team}ลองแล้ว หยุดไว้แค่นี้`;
    case "wantsFix": return `${owner}ขอให้${team}แก้อีกนิด`;
    case "handedOver": return `${team}เอาของไปให้${owner}ลอง`;
    case "fixed": return `${team}แก้ของให้${owner}แล้ว`;
    case "posted": return `${owner}มีเรื่องใหม่: ${problemOf(world, event.problemId)?.title ?? ""}`;
    case "accepted": return `${team}เริ่มทำเรื่องของ${owner}`;
    case "sketched": return `${team}วาดสองแบบให้${owner}เลือก`;
    case "stuck": return `${owner}ลองของที่${team}ทำแล้วติดขัด`;
    case "used": return `${owner}ลองใช้ของที่${team}ทำ ใช้ได้`;
    default: return null;
  }
}

export interface TownNews {
  id: string;
  line: string;
  placeId: string;
}

/** What the others did since this phone last looked. Never your own team's doing: you were there. */
export function newsSince(world: World, since: Moment, count = 3): TownNews[] {
  const news: (TownNews & { worth: number })[] = [];
  const seen = new Set<string>();
  for (const event of [...world.events].reverse()) {
    if (event.at <= since) break;
    const worth = WORTH.indexOf(event.kind);
    const mine = (event.teamId ?? projectOf(world, event.projectId)?.teamId) === "t-orange" || nickOf(world, event.personId) === "ป้านวล";
    if (worth < 0 || mine || !event.placeId || seen.has(event.placeId)) continue;
    const line = tellEvent(world, event);
    if (!line) continue;
    seen.add(event.placeId);
    news.push({ id: event.id, line, placeId: event.placeId, worth });
  }
  return news.sort((a, b) => a.worth - b.worth).slice(0, count).map(({ id, line, placeId }) => ({ id, line, placeId }));
}
