import { Client, GatewayIntentBits, Partials } from "discord.js";

import { loadEnv } from "./env";
import { createDb } from "./db";
import { registerCommands } from "./commands";
import { startProjectSeed } from "./projectseed";
import { registerShiftVoice } from "./shift/voice";
import { registerQuestCommands, registerShiftQuests } from "./quests";
import { registerElementalCommands, startElemental } from "./elemental";
import { ELEMENTAL_SHARED_HEALTH_FILE } from "./elemental/heartbeat";

async function main(): Promise<void> {
  const env = loadEnv();

  // Registering commands is a one-off REST call, never a second bot: it must
  // not log in, because a second shift-voice instance would close and reopen
  // every open voice row of the running one.
  if (process.argv.includes("--register-commands")) {
    if (env.projectseed) await registerCommands(env.projectseed);
    if (env.shiftQuests) await registerQuestCommands(env.core.discordToken, env.shiftQuests.guildId);
    // One POST per command per guild (real and rehearsal); never a PUT.
    if (env.elemental) await registerElementalCommands(env.core.discordToken, env.elemental.guildIds);
    if (!env.projectseed && !env.shiftQuests && !env.elemental) {
      console.log("No slash commands to register: only projectseed, shift-quests and elemental have any");
    }
    return;
  }

  const intents = [
    GatewayIntentBits.Guilds,
    // Voice states are what presence, mic, stream and camera are read from.
    GatewayIntentBits.GuildVoiceStates,
  ];
  if (env.projectseed) {
    // Only so the DM guard can notice a message arrived. It never reads the
    // content — see dm-guard.ts.
    intents.push(GatewayIntentBits.DirectMessages);
  }

  const client = new Client({
    intents,
    // Without the Channel partial, a DM from someone the bot has never messaged
    // arrives with an uncached channel and the DM guard silently never fires.
    partials: env.projectseed ? [Partials.Channel, Partials.Message] : [],
  });

  const modules: { name: string; stop: () => Promise<void> }[] = [];

  // Started first: it checks the quest database schema and throws when the
  // database is older than this bot, before any other module has started.
  const quests = env.shiftQuests ? await registerShiftQuests(client, env.shiftQuests) : null;
  if (env.shiftVoice) {
    modules.push({ name: "shift-voice", ...registerShiftVoice(client, env.shiftVoice) });
  }
  if (quests) {
    modules.push({ name: "shift-quests", ...quests });
  }
  if (env.projectseed) {
    const db = createDb(env.projectseed);
    modules.push({ name: "projectseed", ...(await startProjectSeed(client, db, env.projectseed)) });
  }
  if (env.elemental) {
    // Beside the SHIFT modules (founder decision 2026-11-30), elemental must
    // never take them down: a failed start logs and leaves only elemental off,
    // its heartbeat writes its own file (not the container's health file), and
    // its handlers ignore other guilds and catch their own errors.
    const shared = Boolean(env.shiftVoice || env.shiftQuests || env.projectseed);
    // A stray rejection in an elemental task (including one a feature's start
    // leaves behind) must not end the process mid-event. With elemental on,
    // this applies to the whole process: a rejection nobody handled is logged
    // and the bot keeps running, where Node would otherwise exit and Docker
    // would restart it.
    process.on("unhandledRejection", (reason) => {
      console.error("[bot] unhandled rejection, process kept running:", (reason as Error)?.name ?? "unknown");
    });
    try {
      modules.push({
        name: "elemental",
        ...(await startElemental(client, env.elemental, shared ? { healthFile: ELEMENTAL_SHARED_HEALTH_FILE } : {})),
      });
    } catch (error) {
      console.error("[elemental] failed to start; the module is off:", (error as Error)?.name ?? "error");
    }
  }
  console.log(`Bot starting with modules: ${modules.map((m) => m.name).join(", ")}`);

  client.once("clientReady", () => {
    console.log(`Logged in as ${client.user?.tag}`);
  });

  let stopping = false;
  const shutdown = async (signal: string) => {
    // A second Ctrl-C, or a signal forwarded by pnpm as well, must not close twice.
    if (stopping) return;
    stopping = true;
    console.log(`\n${signal} received, shutting down`);
    for (const module of modules) {
      try {
        await module.stop();
      } catch (error) {
        console.error(`[shutdown] ${module.name} failed to stop cleanly:`, error);
      }
    }
    await client.destroy();
    process.exit(0);
  };

  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));

  await client.login(env.core.discordToken);
}

main().catch((error) => {
  console.error("Bot failed to start:", error);
  process.exit(1);
});
