import { Events, REST, type Client, type Interaction } from "discord.js";
import type pg from "pg";

import { upsertGuildCommands, type CommandRest } from "../commands";
import { createRolePool } from "../pg";
import { createElementalApi, type ElementalApi } from "./api";
import {
  createEvents,
  createSettingsCache,
  isElementalGuild,
  notify,
  runWithAck,
  settingsFast,
  buildCtx,
  type ElementalRuntime,
  type ElementalEventName,
  type ElementalListener,
  type StopFn,
} from "./context";
import { COMMON } from "./copy/common";
import type { ElementalEnv } from "./env";
import { startHeartbeat, type Heartbeat } from "./heartbeat";
import { parseCid } from "./ids";
import { createKeyedQueue } from "./queue";
import { handleMentorDmButton } from "./features/mentordm";
import { handleDmChoice } from "./features/voiceconsent";
import { registry, type Registry } from "./registry";

/**
 * The Elemental hackathon module. Runs inside the shared bot beside the SHIFT
 * modules (BOT_MODULES=shift-voice,shift-quests,elemental; founder decision
 * 2026-11-30), or alone for a rehearsal. Serves every guild in
 * ELEMENTAL_GUILD_IDS (the real guild and the rehearsal guild); each guild's
 * settings row says which edition it writes to.
 *
 * It never DMs a student (a grep test holds that): the DMs go to a Host,
 * Helper or Mentor who joins a team voice room (features/vcboard.ts) and to a
 * booking's own mentor (features/mentordm.ts, ELEMENTAL_MENTOR_DM=on). It never
 * reads message content: slash commands, buttons and modals only.
 */

function commandKey(i: Interaction): string | null {
  if (!i.isChatInputCommand() && !i.isAutocomplete()) return null;
  const sub = i.options.getSubcommand(false);
  return sub ? `${i.commandName} ${sub}` : i.commandName;
}

/** Routes one interaction. Ignores other guilds and other modules' custom ids; never throws. */
export async function handleElementalInteraction(rt: ElementalRuntime, i: Interaction, reg: Registry = registry()): Promise<void> {
  if (!i.inGuild()) {
    // DM buttons only, each feature checks its own custom ids: the mentor's ✅ / ❌ (features/mentordm.ts),
    // then the voice-notice choice (features/voiceconsent.ts). Every other DM is not ours.
    if (!i.isButton()) return;
    const mine = await handleMentorDmButton(rt, i).catch((error: unknown) => {
      console.error(`[elemental] mentor DM button failed: ${(error as Error)?.name ?? "error"}`);
      return true;
    });
    if (!mine) await handleDmChoice(rt, i).catch((error: unknown) => console.error(`[elemental] DM choice failed: ${(error as Error)?.name ?? "error"}`));
    return;
  }
  if (!isElementalGuild(rt.env.guildIds, i)) return;
  try {
    if (i.isAutocomplete()) {
      const handler = reg.autocomplete.get(commandKey(i) ?? "");
      if (!handler) return;
      try {
        const settings = await settingsFast(rt, i.guildId);
        if (!settings) return void (await i.respond([]));
        await handler.run(i, buildCtx(rt, i, settings));
      } catch {
        await i.respond([]).catch(() => undefined);
      }
      return;
    }

    if (i.isChatInputCommand()) {
      const key = commandKey(i) ?? "";
      const handler = reg.commandHandlers.get(key);
      if (!handler) {
        // Registered but not built yet (a stub feature): say so instead of letting Discord time out.
        await runWithAck(rt, i, { ack: "ephemeral" }, `/${key}`, () => notify(i, COMMON.notAvailable));
        return;
      }
      await runWithAck(rt, i, handler, `/${key}`, (ctx) => handler.run(i, ctx));
      return;
    }

    if (i.isMessageComponent() || i.isModalSubmit()) {
      const parsed = parseCid(i.customId);
      if (!parsed) return; // not ours
      const handler = reg.actions.get(parsed.action);
      if (!handler) return;
      await runWithAck(rt, i, handler, `el|${parsed.action}`, (ctx) => handler.run(i, ctx, parsed.args));
      return;
    }

    if (i.isUserContextMenuCommand()) {
      const handler = reg.userCommands.get(i.commandName);
      if (!handler) {
        await runWithAck(rt, i, { ack: "ephemeral" }, "user command", () => notify(i, COMMON.notAvailable));
        return;
      }
      await runWithAck(rt, i, handler, "user command", (ctx) => handler.run(i, ctx));
    }
  } catch (error) {
    console.error(`[elemental] interaction failed: ${(error as Error)?.name ?? "error"}`);
  }
}

export interface RuntimeDeps {
  client: Client;
  api: ElementalApi;
  env: ElementalEnv;
  connected?: () => boolean;
}

export function createRuntime(deps: RuntimeDeps): ElementalRuntime {
  return {
    client: deps.client,
    api: deps.api,
    env: deps.env,
    settings: createSettingsCache(deps.api),
    queues: { channels: createKeyedQueue("channels"), canvas: createKeyedQueue("canvas") },
    events: createEvents(),
    connected: deps.connected ?? (() => true),
  };
}

/** The heartbeat's ping: every guild's settings, which also refreshes the cache. */
export function settingsPing(rt: ElementalRuntime): () => Promise<void> {
  return async () => {
    await Promise.all(rt.env.guildIds.map((guildId) => rt.settings.refresh(guildId)));
  };
}

/** Wires listeners and starts every feature. A feature whose start throws is disabled, alone. */
export async function startFeatures(rt: ElementalRuntime, reg: Registry = registry()): Promise<{ name: string; stop: StopFn }[]> {
  const stops: { name: string; stop: StopFn }[] = [];
  for (const feature of reg.features) {
    for (const [name, listener] of Object.entries(feature.events ?? {})) {
      if (!listener) continue;
      const bound = (payload: unknown) => (listener as (p: unknown, r: ElementalRuntime) => Promise<void> | void)(payload, rt);
      rt.events.on(name as ElementalEventName, bound as ElementalListener<ElementalEventName>);
    }
    if (!feature.start) continue;
    try {
      const stop = await feature.start(rt);
      if (stop) stops.push({ name: feature.name, stop });
    } catch (error) {
      console.error(`[elemental] feature ${feature.name} failed to start and is off: ${(error as Error)?.name ?? "error"}`);
    }
  }
  return stops;
}

/**
 * Deadlines for the elemental pool. Without a connect deadline, a heartbeat
 * against an unreachable pooler waits for the OS (minutes), and shutdown waits
 * on that heartbeat. With it, a checkout fails in a few seconds.
 */
export type ElementalPoolTimeouts = Pick<pg.PoolConfig, "connectionTimeoutMillis" | "idleTimeoutMillis">;

/** Plain numbers (not `as const`): callers and tests pass their own, such as 200 or 0. */
export const ELEMENTAL_POOL_TIMEOUTS: Readonly<Required<ElementalPoolTimeouts>> = { connectionTimeoutMillis: 5_000, idleTimeoutMillis: 30_000 };

/** The longest the shared bot's shutdown waits for elemental to stop. */
export const ELEMENTAL_STOP_TIMEOUT_MS = 5_000;

export function createElementalPool(databaseUrl: string, timeouts: ElementalPoolTimeouts = {}): pg.Pool {
  return createRolePool(databaseUrl, "elemental", { ...ELEMENTAL_POOL_TIMEOUTS, ...timeouts });
}

/**
 * Runs stop, but waits at most ms. The shared bot stops its modules one after
 * another and then the gateway, so a slow elemental stop (a hung database
 * round trip, a queue backing off) would hold the whole SHIFT shutdown.
 * Never throws; whatever stop does after the deadline is left behind and
 * caught.
 */
export async function boundedStop(stop: () => Promise<void>, ms: number): Promise<"stopped" | "failed" | "timed out"> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<"timed out">((resolve) => {
    timer = setTimeout(() => resolve("timed out"), ms);
    timer.unref?.();
  });
  const work = Promise.resolve()
    .then(stop)
    .then(
      () => "stopped" as const,
      (error: unknown) => {
        console.error(`[elemental] stop failed: ${(error as Error)?.name ?? "error"}`);
        return "failed" as const;
      },
    );
  try {
    const result = await Promise.race([work, deadline]);
    if (result === "timed out") console.error(`[elemental] stop took over ${ms} ms; the shared bot goes on without it`);
    return result;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Starts the module. Never throws for a database that is down: the heartbeat
 * keeps trying, interactions answer "busy", and the container stays
 * unhealthy until the database answers.
 */
export async function startElemental(
  client: Client,
  env: ElementalEnv,
  options: { healthFile?: string; stopTimeoutMs?: number; poolTimeouts?: ElementalPoolTimeouts } = {},
): Promise<{ stop: () => Promise<void> }> {
  const pool = createElementalPool(env.databaseUrl, options.poolTimeouts);
  let connected = false;
  const rt = createRuntime({ client, api: createElementalApi(pool), env, connected: () => connected });

  client.on(Events.ShardReady, () => (connected = true));
  client.on(Events.ShardResume, () => (connected = true));
  client.on(Events.ShardDisconnect, () => (connected = false));
  client.on(Events.ShardReconnecting, () => (connected = false));
  // The shared bot has no process-wide rejection handler, so nothing elemental
  // starts may leave a rejection behind: this listener, the heartbeat, every
  // feature timer and queue catch their own errors.
  client.on(Events.InteractionCreate, (i) => {
    handleElementalInteraction(rt, i).catch((error: unknown) =>
      console.error(`[elemental] interaction failed: ${(error as Error)?.name ?? "error"}`),
    );
  });

  const heartbeat: Heartbeat = startHeartbeat({ ping: settingsPing(rt), connected: rt.connected, healthFile: options.healthFile });
  const features = await startFeatures(rt);
  console.log(`[elemental] serving ${env.guildIds.length} guild(s); ${registry().commands.length} command(s) built`);

  async function stopAll(): Promise<void> {
    for (const feature of features.reverse()) {
      try {
        await feature.stop();
      } catch (error) {
        console.error(`[elemental] feature ${feature.name} failed to stop: ${(error as Error)?.name ?? "error"}`);
      }
    }
    await heartbeat.stop();
    await Promise.all([rt.queues.channels.stop(), rt.queues.canvas.stop()]);
    await pool.end();
  }

  return {
    async stop() {
      await boundedStop(stopAll, options.stopTimeoutMs ?? ELEMENTAL_STOP_TIMEOUT_MS);
    },
  };
}

/** --register-commands: POST each command to each guild in ELEMENTAL_GUILD_IDS. Never PUT. */
export async function registerElementalCommands(token: string, guildIds: readonly string[], rest?: CommandRest): Promise<number> {
  const client: CommandRest = rest ?? (new REST({ version: "10" }).setToken(token) as unknown as CommandRest);
  const reg = registry();
  return upsertGuildCommands(client, guildIds, [...reg.commands, ...reg.contextMenus], "elemental");
}
