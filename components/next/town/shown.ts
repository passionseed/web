import type { World } from "@/lib/next/types";
import type { TownScene } from "@/lib/next/world/scene";

/**
 * What this phone last saw in the town. The difference between that and the world now is
 * what the town plays: a boat that left, a night that passed, a gate that opened.
 */
export interface Shown {
  seq: number;
  now: string;
  boats: Record<string, string>;
  gates: Record<string, boolean>;
}

const KEY = "passionseed:next:shown";
let memory: Shown | null = null;

export function readShown(world: World): Shown | null {
  let shown = memory;
  try {
    shown = JSON.parse(localStorage.getItem(KEY) ?? "null") as Shown | null;
  } catch {
    // Blocked or broken storage: what this page remembers is enough.
  }
  // A smaller number means the town was started over.
  return shown && typeof shown.seq === "number" && shown.seq <= world.seq && shown.boats && shown.gates ? shown : null;
}

export function writeShown(world: World, scene: TownScene, gateTeam: string): void {
  const last = readShown(world);
  memory = {
    seq: world.seq,
    now: world.now,
    boats: Object.fromEntries(scene.boats.map(({ team, placeId }) => [team.id, placeId])),
    gates: { ...last?.gates, [gateTeam]: scene.gateOpen },
  };
  try {
    localStorage.setItem(KEY, JSON.stringify(memory));
  } catch {
    // The town still plays; it may play the same thing again next time.
  }
}
