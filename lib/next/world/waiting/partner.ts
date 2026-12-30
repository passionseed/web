import type { Person, Waiting, World } from "../../types";
import { newTipFor } from "../../problems/tips";
import { ownerMoves, problemsOf, turnFor, type Turn } from "../../problems/turn";
import { dayOf } from "../dates";
import { nickOf, projectOf, teamOf } from "../select";

/** The line and the button for a turn that only the owner can answer. */
function ask(world: World, turn: Turn): Pick<Waiting, "id" | "line" | "button" | "since"> | null {
  if (turn.kind === "asked") {
    const { request } = turn;
    return { id: request.id, line: `${teamOf(world, request.teamId)?.name}ขอมาคุยด้วย`, button: "ดูว่าใครมา", since: request.check?.at ?? request.sentAt };
  }
  if (turn.kind === "rewrite") return { id: "rewrite", line: "ทีมงานขอให้เขียนเรื่องนี้ใหม่", button: "เขียนใหม่", since: world.now };
  if (!("project" in turn)) return null;
  const { project } = turn;
  const name = teamOf(world, project.teamId)?.name ?? "ทีม";
  const round = `${project.id}-${project.handovers.length}`;
  switch (turn.kind) {
    case "sketches": return { id: `choose-${project.id}`, line: `${name}วาดมาสองแบบ`, button: "เลือกแบบ", since: world.now };
    case "agree": return { id: `agree-${round}`, line: `${name}เอาของมาส่งแล้ว`, button: "ลองดู", since: turn.handover.at };
    case "tryToday": return { id: `try-${round}-${dayOf(world.now)}`, line: `ลองวันที่ ${turn.day} เป็นยังไงบ้าง`, button: "บอกทีม", since: world.now };
    case "decide": return { id: `decide-${round}`, line: "ลองครบแล้ว จะใช้ต่อไหม", button: "ตัดสินใจ", since: world.now };
    default: return null;
  }
}

/** The same turn the owner's page shows, so the bar and the page can never disagree. The first problem is their home page. */
export function waitingForPartner(world: World, me: Person): Waiting[] {
  const mine = problemsOf(world, me.id);
  const list = mine.flatMap((problem, index): Waiting[] => {
    const turn = turnFor(world, problem);
    const asked = ownerMoves(turn) ? ask(world, turn) : null;
    return asked ? [{ ...asked, href: index === 0 ? "/next/partner" : `/next/partner/p/${problem.id}`, placeId: problem.placeId }] : [];
  });
  const tip = newTipFor(world, me.id);
  if (tip) {
    const team = teamOf(world, projectOf(world, tip.projectId)?.teamId)?.name ?? "ทีม";
    list.push({ id: tip.id, line: `${nickOf(world, tip.fromId)}บอกว่าของ${team}ใช้ได้จริง`, button: "ดูว่าคืออะไร", href: "/next/partner", placeId: me.placeId, fromId: tip.fromId, since: tip.at });
  } else if (!mine.some((problem) => problem.state !== "closed")) {
    list.push({ id: `post-${me.id}`, line: "มีเรื่องอะไรกวนใจอยู่ไหม", button: "เล่าให้ฟัง", href: mine.length ? "/next/partner/new" : "/next/partner", placeId: me.placeId, since: world.now });
  }
  return list;
}
