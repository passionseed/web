import type { Person, Place, Team, TownEvent, World } from "../types";
import { canSeeProblem, isUp } from "../problems/hold";
import { liveProjectOf, openRequestOf, problemOf, stageOf } from "./select";

/** What the town shows, worked out from the world. The drawing never decides anything by itself. */
export interface TownScene {
  places: { place: Place; asking: boolean; kept: boolean; stopped: boolean; sign?: { problemId: string; title: string } }[];
  /** `making`: they're putting something together right now. */
  boats: { team: Team; placeId: string; making: boolean }[];
  people: { person: Person; placeId: string }[];
  gateOpen: boolean;
}

/** Where a team is right now: out with someone, asking พี่แนน, or back at the workshop making it. */
export function whereIs(world: World, team: Team): string {
  const project = liveProjectOf(world, team.id);
  if (project) {
    const making = ["sketch", "build", "fixing"].includes(stageOf(world, project));
    return making ? "workshop" : (problemOf(world, project.problemId)?.placeId ?? "workshop");
  }
  const request = openRequestOf(world, team.id);
  return request && request.state !== "withPartner" ? "sala" : "workshop";
}

/** Whose gate the viewer sees: their own team's, or the team this preview follows. */
export function gateTeamOf(viewer: Person | undefined): string {
  return viewer?.role === "maker" && viewer.teamId ? viewer.teamId : "t-orange";
}

/** `gateUnseen`: the gate is open in the world, but its team hasn't stood in front of it yet. */
export function sceneOf(world: World, viewer: Person | undefined, gateUnseen = false): TownScene {
  const gateTeam = gateTeamOf(viewer);
  const gateOpen = !gateUnseen && world.events.some((event) => event.kind === "gateOpened" && event.teamId === gateTeam);
  const boats = world.teams.map((team) => {
    const project = liveProjectOf(world, team.id);
    return { team, placeId: whereIs(world, team), making: Boolean(project && ["build", "fixing"].includes(stageOf(world, project))) };
  });
  return {
    gateOpen,
    boats,
    places: world.places.map((place) => {
      const problems = world.problems.filter((problem) => problem.placeId === place.id);
      const open = problems.filter((problem) => problem.state === "open" && (viewer ? canSeeProblem(world, problem, viewer.id) : isUp(problem))).at(-1);
      const last = world.projects
        .filter((project) => problems.some((problem) => problem.id === project.problemId))
        .map((project) => stageOf(world, project))
        .at(-1);
      const visible = !place.behindGate || gateOpen;
      return {
        place,
        asking: Boolean(open) && visible,
        kept: last === "kept",
        stopped: last === "stopped",
        sign: open && visible ? { problemId: open.id, title: open.title } : undefined,
      };
    }),
    people: world.people.flatMap((person) => {
      const boat = boats.find((item) => item.team.id === person.teamId);
      const placeId = boat?.placeId ?? person.placeId ?? (person.role === "visitor" ? "sala" : undefined);
      return placeId ? [{ person, placeId }] : [];
    }),
  };
}

/** The last thing that happened in each place, newest first. This is all the town ever says. */
export function newsOf(world: World, viewer: Person | undefined, count = 6): TownEvent[] {
  const { gateOpen } = sceneOf(world, viewer);
  const seen = new Set<string>();
  const news: TownEvent[] = [];
  for (const event of [...world.events].reverse()) {
    if (!event.placeId || seen.has(event.placeId) || event.kind === "posted" || event.kind === "gateOpened") continue;
    if (!gateOpen && world.places.find((place) => place.id === event.placeId)?.behindGate) continue;
    seen.add(event.placeId);
    news.push(event);
    if (news.length === count) break;
  }
  return news;
}
