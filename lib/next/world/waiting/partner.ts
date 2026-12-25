import type { Person, Waiting, World } from "../../types";
import { projectForProblem, stageOf, teamOf, trialIsOver } from "../select";

/** Owned by the partner lead after the first push. */
export function waitingForPartner(world: World, me: Person): Waiting[] {
  const list: Waiting[] = [];
  const mine = world.problems.filter((problem) => problem.ownerId === me.id);
  for (const problem of mine) {
    const href = `/next/partner/p/${problem.id}`;
    const base = { href, placeId: problem.placeId };
    for (const request of world.requests) {
      if (request.problemId === problem.id && request.state === "withPartner") {
        list.push({ id: request.id, line: `${teamOf(world, request.teamId)?.name}ขอมาคุยด้วย`, button: "ดูว่าใครมา", ...base, since: request.check?.at ?? request.sentAt });
      }
    }
    const project = projectForProblem(world, problem.id);
    if (!project) continue;
    const name = teamOf(world, project.teamId)?.name ?? "";
    const stage = stageOf(world, project);
    if (stage === "choosing") list.push({ id: `choose-${project.id}`, line: `${name}วาดมาสองแบบ`, button: "เลือกแบบ", ...base, since: world.now });
    if (stage === "agree") list.push({ id: `agree-${project.id}-${project.handovers.length}`, line: `${name}เอาของมาส่งแล้ว`, button: "ลองดู", ...base, since: project.handovers.at(-1)!.at });
    if (stage === "trying" && trialIsOver(world, project)) list.push({ id: `decide-${project.id}-${project.handovers.length}`, line: "ลองครบแล้ว จะใช้ต่อไหม", button: "ตัดสินใจ", ...base, since: world.now });
    else if (stage === "trying" && project.trial!.startDate <= world.now && !project.tryDays.some((day) => day.version === project.trial!.version && day.date === world.now.slice(0, 10))) {
      list.push({ id: `try-${project.id}-${world.now.slice(0, 10)}`, line: "วันนี้ใช้ได้ไหม", button: "ลองแล้วบอก", ...base, since: world.now });
    }
  }
  if (!mine.some((problem) => problem.state !== "closed")) {
    list.push({ id: `post-${me.id}`, line: "มีเรื่องอะไรกวนใจอยู่ไหม", button: "เล่าให้ฟัง", href: "/next/partner/new", placeId: me.placeId, since: world.now });
  }
  return list;
}
