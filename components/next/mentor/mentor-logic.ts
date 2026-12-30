import type { MentorQuestion, Project, Stage, Team, TownEvent, World } from "@/lib/next/types";
import { liveProjectOf, nickOf, openRequestOf, problemOf, stageOf } from "@/lib/next/world/select";

export interface TeamNow {
  /** What they're doing, in one line. */
  line: string;
  title?: string;
  /** The work a question would be about. */
  project?: Project;
  stage?: Stage;
}

const DOING: Record<Stage, (owner: string) => string> = {
  talk: (owner) => `กำลังจะไปคุยกับ${owner}`,
  visit: () => "คุยแล้ว รอไปดูของจริง",
  sketch: () => "กำลังวาดสองแบบ",
  checking: () => "รอพี่แนนอ่านก่อนส่ง",
  choosing: (owner) => `รอ${owner}เลือกแบบ`,
  build: () => "กำลังลงมือทำ",
  agree: (owner) => `ส่งของแล้ว รอตกลงวันลองกับ${owner}`,
  trying: (owner) => `${owner}กำลังลองใช้จริง`,
  fixing: (owner) => `กำลังแก้ตามที่${owner}ขอ`,
  kept: (owner) => `จบแล้ว ${owner}ใช้ต่อ`,
  stopped: () => "จบแล้ว หยุดไว้แค่นั้น",
};

/** The running project, else the request that's waiting, else the last thing they made. */
export function teamNow(world: World, team: Team): TeamNow {
  const live = liveProjectOf(world, team.id);
  const request = live ? undefined : openRequestOf(world, team.id);
  const project = live ?? world.projects.filter((item) => item.teamId === team.id).at(-1);
  const problem = problemOf(world, request?.problemId ?? project?.problemId);
  const owner = nickOf(world, problem?.ownerId) || "เจ้าของเรื่อง";
  const stage = project && stageOf(world, project);

  if (request) {
    const line = {
      checking: `รอทีมงานตรวจก่อนไปหา${owner}`,
      held: "ต้องแก้คำขอก่อนส่งอีกที",
      withPartner: `รอ${owner}ตอบรับ`,
    }[request.state as "checking" | "held" | "withPartner"];
    return { line, title: problem?.title, project, stage };
  }
  if (!project || !stage) return { line: "ยังไม่ได้เลือกเรื่อง" };
  return { line: DOING[stage](owner), title: problem?.title, project, stage };
}

/** The newest thing that happened to this team. */
export function lastEvent(world: World, teamId: string): TownEvent | undefined {
  return world.events
    .filter((event) => event.teamId === teamId || world.projects.some((project) => project.id === event.projectId && project.teamId === teamId))
    .reduce<TownEvent | undefined>((latest, event) => (!latest || event.at >= latest.at ? event : latest), undefined);
}

/** Everything asked of this team, newest first. */
export function questionsFor(world: World, teamId: string): MentorQuestion[] {
  return world.questions
    .filter((question) => world.projects.some((project) => project.id === question.projectId && project.teamId === teamId))
    .reverse();
}

const BUILDING = ["ชิ้นเล็กสุดที่เขาลองได้คืออะไร", "ลองบนมือถือแบบที่เขาใช้แล้วหรือยัง", "ถ้ามือเขาเปียกอยู่ ยังกดได้ไหม"];
const CHOOSING = ["สองแบบนี้ต่างกันตรงไหนจริง ๆ", "แบบไหนใช้ได้ตอนที่ยุ่งที่สุด", "ถ้าเขาไม่เอาทั้งคู่ จะทำยังไงต่อ"];
const TRYING = ["ถ้าวันไหนเขาไม่อยู่ ใครเป็นคนกด", "จะรู้ได้ยังไงว่าเขาเลิกใช้แล้ว", "ตอนเขาใช้ ได้ไปยืนดูหรือยัง"];
const DONE = ["ถ้าทำใหม่ จะเริ่มต่างจากเดิมตรงไหน", "มีอะไรที่อยากจำไว้ใช้รอบหน้า", "อะไรที่เดาผิดตั้งแต่แรก"];

/** Good questions to start from, fitted to where the team is. */
export const EXAMPLES: Record<Stage, string[]> = {
  talk: ["จะถามอะไรเป็นข้อแรก", "ถ้าไปถึงแล้วเขายุ่งอยู่ จะทำยังไง", "อยากรู้อะไรที่ยังเดาอยู่"],
  visit: ["จะยืนตรงไหนไม่ให้เกะกะเขา", "จะนับอะไร", "ได้ยินอะไรที่ไม่ตรงกับที่เดาไว้"],
  sketch: CHOOSING,
  checking: CHOOSING,
  choosing: CHOOSING,
  build: BUILDING,
  agree: TRYING,
  trying: TRYING,
  fixing: ["เขาติดตรงไหนกันแน่", "ถ้าแก้ได้ข้อเดียว จะแก้ข้อไหน", "แก้แล้วจะรู้ได้ยังไงว่าหาย"],
  kept: DONE,
  stopped: DONE,
};
