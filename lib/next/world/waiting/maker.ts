import type { Person, Waiting, World } from "../../types";
import { isUp } from "../../problems/hold";
import { broughtBy } from "../../problems/tips";
import { newVerdictFor, opensFor } from "../../proof";
import { liveProjectOf, nickOf, openRequestOf, ownerOf, problemOf, stageOf, teamOf } from "../select";

/** What's waiting for a maker: always the next real step, never a list of tasks. */
export function waitingForMaker(world: World, me: Person): Waiting[] {
  const team = teamOf(world, me.teamId);
  if (!team) return [];
  const list: Waiting[] = [];
  const room = `/next/team/${team.id}`;

  for (const question of world.questions) {
    const project = world.projects.find((item) => item.id === question.projectId);
    if (project?.teamId === team.id && !question.answer) {
      list.push({ id: question.id, line: `${nickOf(world, question.byId)}ถามว่า ${question.text}`, button: "ไปตอบ", href: `${room}#q-${question.id}`, fromId: question.byId, since: question.at });
    }
  }

  // The answer they've been waiting for: they see it land on their record before anything else starts.
  const verdict = newVerdictFor(world, me.id, me.id);
  if (verdict) {
    const line = `${nickOf(world, verdict.byId)}ให้คำตอบแล้ว`;
    list.push({ id: `verdict-${verdict.id}`, line, button: "ไปดู", href: `/next/people/${me.id}`, fromId: verdict.byId, since: verdict.at });
  }

  const project = liveProjectOf(world, team.id);
  if (project) {
    const problem = problemOf(world, project.problemId)!;
    const owner = nickOf(world, problem.ownerId);
    const step = { href: `${room}/do`, placeId: problem.placeId, fromId: problem.ownerId, since: project.startedAt };
    switch (stageOf(world, project)) {
      case "talk": list.push({ id: `talk-${project.id}`, line: `${owner}รอคุยอยู่`, button: "ไปคุย", ...step }); break;
      case "visit": list.push({ id: `visit-${project.id}`, line: `ไปยืนดูของจริงสักพัก`, button: "ไปดู", ...step }); break;
      case "sketch": list.push({ id: `sketch-${project.id}`, line: `วาดสองแบบให้${owner}เลือก`, button: "เริ่มวาด", ...step }); break;
      case "build": list.push({ id: `build-${project.id}`, line: `${owner}เลือกแล้ว ถึงตาลงมือทำ`, button: "ลงมือทำ", ...step, since: project.sketchAnswer?.at ?? project.startedAt }); break;
      case "fixing": list.push({ id: `fix-${project.id}-${project.handovers.length}`, line: `${owner}ขอให้แก้: ${project.decisions.at(-1)?.why ?? ""}`, button: "ไปแก้", ...step, since: project.decisions.at(-1)!.at }); break;
      default: break;
    }
    return list;
  }

  const request = openRequestOf(world, team.id);
  if (request?.state === "held") {
    list.push({ id: `held-${request.id}`, line: `พี่แนนฝากแก้ก่อนไปหา${nickOf(world, problemOf(world, request.problemId)?.ownerId)}`, button: "ไปแก้", href: `/next/problems/${request.problemId}`, fromId: request.check?.byId, since: request.check?.at ?? request.sentAt });
  }
  if (!request) {
    // An owner who said no to this team isn't asked again by the bar.
    const saidNo = new Set(world.requests.filter((item) => item.teamId === team.id && item.state === "declined").map((item) => item.problemId));
    const free = world.problems.filter((problem) => problem.state === "open" && isUp(problem) && !saidNo.has(problem.id));
    const wanted = free.find((problem) => broughtBy(world, team, problem));
    if (wanted) {
      const first = ownerOf(world, broughtBy(world, team, wanted)!)?.nick ?? "";
      list.push({ id: `wanted-${wanted.id}`, line: `${nickOf(world, wanted.ownerId)}อยากลองของที่ทีมทำให้${first}`, button: "ไปดู", href: `/next/problems/${wanted.id}`, placeId: wanted.placeId, fromId: wanted.ownerId, since: wanted.postedAt });
    }
    // A harder one that their own work opened comes first, then whatever was put up last.
    const choices = free.filter((problem) => opensFor(world, team.id, problem).open);
    const open = choices.find((problem) => problem.needs.length) ?? choices.at(-1);
    if (open) list.push({ id: `open-${open.id}`, line: open.title, button: "ไปดูเรื่องนี้", href: `/next/problems/${open.id}`, placeId: open.placeId, fromId: open.ownerId, since: open.postedAt });
  }
  return list;
}
