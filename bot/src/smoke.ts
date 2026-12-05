/**
 * Smoke check for a freshly built bot image, run once by bot/deploy.sh before
 * the old container is stopped:
 *
 *   docker run --rm --network none --env-file bot.env <image> node --import tsx bot/src/smoke.ts --env
 *   pnpm bot:smoke                                   # the same here, without --env
 *
 * Loads every module the bot loads (so a missing dependency, sprite file or CA
 * file fails here and not after the swap), draws a tiny island with the real
 * renderer (the still PNG and the moving GIF) and, with --env, validates the environment the way startup does.
 * Nothing here logs in to Discord or connects to a database.
 *
 * Prints one line, `smoke ok ... health=file|none`, and exits 0; or prints
 * `smoke failed: <step>: <reason>` and exits 1. `health=none` means no chosen
 * module touches the Docker health file (projectseed alone), so deploy waits
 * for a steady container instead of a healthy one. elemental's heartbeat
 * touches it only when elemental runs alone; beside other modules it writes
 * its own file (bot/src/elemental/heartbeat.ts).
 */
import { existsSync, readFileSync } from "node:fs";

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

async function step<T>(name: string, run: () => Promise<T> | T): Promise<T> {
  try {
    return await run();
  } catch (error) {
    throw new Error(`${name}: ${error instanceof Error ? error.message : String(error)}`);
  }
}

async function main(): Promise<string> {
  // The modules index.ts imports. Importing index.ts itself would start the bot.
  const { loadEnv } = await step("load env", () => import("./env"));
  await step("load commands", () => import("./commands"));
  await step("load db", () => import("./db"));
  await step("load projectseed", () => import("./projectseed"));
  await step("load shift-voice", () => import("./shift/voice"));
  await step("load shift-quests", () => import("./quests"));
  const { registry } = await step("load elemental", () => import("./elemental/registry"));
  await step("load elemental module", () => import("./elemental"));
  await step("build elemental commands", () => registry());
  const { renderIsland } = await step("load renderer", () => import("./quests/island/render"));

  const island = await step("render island", () =>
    renderIsland(
      [
        { slot: 1, stage: 0, visitor: false, key: false, helper: false, lantern: false, name: null, mine: false },
        { slot: 2, stage: 4, visitor: true, key: true, helper: true, lantern: false, name: "smoke", mine: true },
        { slot: 3, stage: 7, visitor: true, key: false, helper: false, lantern: true, name: null, mine: false },
      ],
      { scale: 1, markMine: true, festival: true }
    )
  );
  const signed = PNG_SIGNATURE.every((byte, k) => island.png[k] === byte);
  if (!signed || island.width < 1 || island.height < 1 || island.numbers.size !== 3) {
    throw new Error(`render island: unexpected output (${island.width}x${island.height}, ${island.png.length} bytes)`);
  }

  // The moving island: gifenc and lib/shift-island/live must be in the image.
  const { renderIslandGif } = await step("load gif renderer", () => import("./quests/island/gif"));
  const moving = await step("render island gif", () => renderIslandGif([], { scale: 1, phase: "dawn", festival: true }));
  if (moving.gif.subarray(0, 6).toString("latin1") !== "GIF89a" || moving.frames < 2) {
    throw new Error(`render island gif: unexpected output (${moving.frames} frames, ${moving.gif.length} bytes)`);
  }
  // The story's scenes come from components/shift/island/story/scenes.ts: it must be in the image.
  const { storyGif, STORY_PAGES } = await step("load story", () => import("./quests/story"));
  const story = await step("render story page", () => storyGif(STORY_PAGES - 1));
  if (!story) throw new Error("render story page: no picture");
  // The tree pictures (🔍, gifts, seeds) come from lib/shift-island/tree-closeup.ts and tree-style.ts: they must be in the image.
  const { seedPreviewPng } = await step("load tree pictures", () => import("./quests/island/closeup-png"));
  const seeds = await step("render tree seeds", () => seedPreviewPng());
  if (!PNG_SIGNATURE.every((byte, k) => seeds[k] === byte)) throw new Error(`render tree seeds: unexpected output (${seeds.length} bytes)`);

  // P'Seed's portrait and avatar come from lib/shift-island/seed-art.ts: it must be in the image.
  const { hostPortraitPng, hostAvatarPng } = await step("load host pictures", () => import("./quests/island/host"));
  const host = await step("render host portrait", () => hostPortraitPng());
  const avatar = await step("render host avatar", () => hostAvatarPng());
  if (![host, avatar].every((png) => PNG_SIGNATURE.every((byte, k) => png[k] === byte))) {
    throw new Error(`render host pictures: unexpected output (${host.length} and ${avatar.length} bytes)`);
  }

  let modules = "unchecked";
  let health = "unchecked";
  if (process.argv.includes("--env")) {
    const env = await step("env", () => loadEnv());
    const names = [
      env.shiftVoice && "shift-voice",
      env.shiftQuests && "shift-quests",
      env.projectseed && "projectseed",
      env.elemental && "elemental",
    ];
    modules = names.filter(Boolean).join(",");
    // shift-voice's heartbeat, the quests delivery loop and (alone) elemental's heartbeat touch the health file.
    const elementalAlone = Boolean(env.elemental) && !env.shiftVoice && !env.shiftQuests && !env.projectseed;
    health = env.shiftVoice || env.shiftQuests || elementalAlone ? "file" : "none";
  }

  const revision = existsSync("REVISION") ? readFileSync("REVISION", "utf8").trim() : "local";
  return `smoke ok rev=${revision} modules=${modules} island=${island.width}x${island.height} png=${island.png.length}B gif=${moving.gif.length}B tree=${seeds.length}B host=${host.length}B health=${health}`;
}

main().then(
  (line) => {
    console.log(line);
    process.exit(0);
  },
  (error: unknown) => {
    console.error(`smoke failed: ${error instanceof Error ? error.message : String(error)}`);
    process.exit(1);
  }
);
