/**
 * Works out the best way for a ship through every loop a team can fly, and writes lib/shift-high/voyageChoices.ts. Run it
 * after moving a planet or changing voyageRoute.ts:
 *
 *   pnpm exec tsx scripts/shift-high/voyage-ways.ts
 *
 * It runs on several cores and takes a few minutes. The app only looks the answer up.
 */
import { spawn } from "node:child_process";
import { writeFileSync } from "node:fs";
import { cpus } from "node:os";
import { join } from "node:path";

import { type Place, planOf, wayKey } from "@/lib/shift-high/voyageMap";
import { bestOf, choicesFor, faultsOf, routeOf } from "@/lib/shift-high/voyageRoute";

const PLANETS = [1, 2, 3, 4, 5, 6, 7];
/** One to three planets, in the order of their numbers, as a plan keeps them. */
const LOOPS = PLANETS.flatMap((a) => [[a], ...PLANETS.filter((b) => b > a).flatMap((b) => [[a, b], ...PLANETS.filter((c) => c > b).map((c) => [a, b, c])])]);
/** From where the last loop ended, from the start, from a loop's own first planet, and into the black hole. */
const WAYS: Place["at"][][] = [
  ...LOOPS.flatMap((loop) => [["start", ...loop] as Place["at"][], ...PLANETS.filter((from) => from !== loop[0]).map((from) => [from, ...loop]), loop]),
  ...(["start", ...PLANETS] as Place["at"][]).map((from): Place["at"][] => [from, "hole"]),
];
const all = [...new Map(WAYS.map((at) => [wayKey(at), at])).values()];

function solve(at: Place["at"][]): string {
  const { starts, rounds, sky } = planOf(at);
  const plain = bestOf(starts, rounds, sky, choicesFor(rounds.length, starts.length, false));
  const { near, sharp, blocked } = faultsOf(routeOf(starts, rounds, sky, plain.choice)!.points, sky);
  if (near === 0 && sharp < 0.2 && blocked < 4) return plain.choice;
  const wide = bestOf(starts, rounds, sky, choicesFor(rounds.length, starts.length, true));
  return wide.cost < plain.cost ? wide.choice : plain.choice;
}

const [part, parts] = process.argv.slice(2).map(Number);
if (parts) {
  for (const [i, at] of all.entries()) if (i % parts === part) console.log(`${wayKey(at)} ${solve(at)}`);
} else {
  const count = Math.max(1, Math.min(6, cpus().length - 2));
  const runs = Array.from({ length: count }, (_, i) => new Promise<string>((resolve, reject) => {
    const run = spawn("pnpm", ["exec", "tsx", __filename, String(i), String(count)], { stdio: ["ignore", "pipe", "inherit"] });
    let out = "";
    run.stdout.on("data", (chunk: Buffer) => (out += chunk.toString()));
    run.on("close", (code) => (code === 0 ? resolve(out) : reject(new Error(`part ${i} stopped with ${code}`))));
  }));
  void Promise.all(runs).then((outs) => {
    const lines = outs.join("").trim().split("\n").sort();
    const file = join(__dirname, "../../lib/shift-high/voyageChoices.ts");
    writeFileSync(file, `/** How a ship flies each way, by the places on it. Written by scripts/shift-high/voyage-ways.ts; the letters are explained in voyageRoute.ts. */\nexport const VOYAGE_CHOICES: Readonly<Record<string, string>> = {\n${lines.map((line) => `  ${JSON.stringify(line.split(" ")[0])}: ${JSON.stringify(line.split(" ")[1])},`).join("\n")}\n};\n`);
    console.log(`${lines.length} ways written`);
  });
}
