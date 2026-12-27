import {
  ApplicationCommandType,
  InteractionContextType,
  PermissionFlagsBits,
  type RESTPostAPIChatInputApplicationCommandsJSONBody,
  type RESTPostAPIContextMenuApplicationCommandsJSONBody,
} from "discord.js";

import type { ActionHandler, AutocompleteHandler, CommandHandler, ElementalFeature, UserCommandHandler } from "./context";
import { feature as join } from "./features/join";
import { feature as teams } from "./features/teams";
import { feature as teamops } from "./features/teamops";
import { feature as canvas } from "./features/canvas";
import { feature as interview } from "./features/interview";
import { feature as tester } from "./features/tester";
import { feature as staff } from "./features/staff";
import { feature as schedule } from "./features/schedule";
import { feature as bell } from "./features/bell";
import { feature as exportFeature } from "./features/export";
import { feature as handin } from "./features/handin";
import { feature as powerup } from "./features/powerup";
import { feature as report } from "./features/report";
import { feature as mentor } from "./features/mentor";
import { feature as teamroom } from "./features/teamroom";
import { feature as ticket } from "./features/ticket";
import { feature as vcboard } from "./features/vcboard";
import { feature as teamnotes } from "./features/teamnotes";
import { feature as learn } from "./features/learn";
import { feature as voiceconsent } from "./features/voiceconsent";
import { feature as voicedm } from "./features/voicedm";
import { feature as demoday } from "./features/demoday";
import { feature as voicelog } from "./features/voicelog";
import { feature as teamlookup } from "./features/teamlookup";
import { feature as mentordm } from "./features/mentordm";
import { feature as judgerooms } from "./features/judgerooms";
import { feature as shifthigh } from "./features/shifthigh";

/**
 * The fixed list of Elemental features. Each later ticket replaces its own
 * features/<name>.ts (keeping `export const feature`); nobody edits this
 * file or index.ts again, so parallel tickets never conflict here.
 */
export const FEATURES: readonly ElementalFeature[] = [
  join,
  teams,
  teamops,
  canvas,
  tester,
  interview,
  staff,
  schedule,
  bell,
  exportFeature,
  handin,
  powerup,
  report,
  mentor,
  teamroom,
  ticket,
  vcboard,
  teamnotes,
  learn,
  voicelog,
  voiceconsent,
  voicedm,
  teamlookup,
  mentordm,
  judgerooms,
  demoday,
  shifthigh,
];

/** The one staff command every feature's staff tools hang off: /el <tool>. */
export const STAFF_COMMAND = "el";
/**
 * /el is shown to members with this permission. Manage Events, not Manage
 * Server: scripts/elemental/setup-guild.ts can give it to the staff roles with
 * the bot's own token, and it lets them do nothing else that matters here.
 */
export const EL_VISIBLE_PERMISSION = PermissionFlagsBits.ManageEvents;
/** Discord's cap on subcommands per command. */
export const MAX_SUBCOMMANDS = 25;
/** Discord's cap on user context-menu commands per guild. */
export const MAX_USER_COMMANDS = 5;

export interface Registry {
  features: readonly ElementalFeature[];
  /** JSON bodies to register, one POST each per guild. */
  commands: RESTPostAPIChatInputApplicationCommandsJSONBody[];
  /** User context-menu command bodies, registered after the slash commands. */
  contextMenus: RESTPostAPIContextMenuApplicationCommandsJSONBody[];
  commandHandlers: Map<string, CommandHandler>;
  /** User context-menu commands by name (right-click a member > Apps). */
  userCommands: Map<string, UserCommandHandler>;
  actions: Map<string, ActionHandler>;
  autocomplete: Map<string, AutocompleteHandler>;
}

function mergeInto<T>(map: Map<string, T>, entries: Record<string, T> | undefined, kind: string, owner: string): void {
  for (const [key, handler] of Object.entries(entries ?? {})) {
    if (map.has(key)) throw new Error(`Duplicate elemental ${kind} "${key}" (in ${owner})`);
    map.set(key, handler);
  }
}

/**
 * Every command is guild-only: never usable in a DM with the bot, the
 * private exchange students must learn not to trust (bot/README.md).
 */
function guildOnly(body: RESTPostAPIChatInputApplicationCommandsJSONBody): RESTPostAPIChatInputApplicationCommandsJSONBody {
  return { ...body, type: ApplicationCommandType.ChatInput, contexts: [InteractionContextType.Guild] };
}

export function buildRegistry(features: readonly ElementalFeature[]): Registry {
  const commandHandlers = new Map<string, CommandHandler>();
  const actions = new Map<string, ActionHandler>();
  const autocomplete = new Map<string, AutocompleteHandler>();
  const userCommands = new Map<string, UserCommandHandler>();
  const commands: RESTPostAPIChatInputApplicationCommandsJSONBody[] = [];
  const names = new Set<string>();
  const subcommands: NonNullable<ElementalFeature["staffSubcommands"]> = [];
  const subNames = new Set<string>();
  const featureNames = new Set<string>();

  for (const feature of features) {
    if (featureNames.has(feature.name)) throw new Error(`Duplicate elemental feature "${feature.name}"`);
    featureNames.add(feature.name);
    for (const command of feature.commands ?? []) {
      if (command.name === STAFF_COMMAND) {
        throw new Error(`"${STAFF_COMMAND}" is built from staffSubcommands (in ${feature.name})`);
      }
      if (names.has(command.name)) throw new Error(`Duplicate elemental command "/${command.name}" (in ${feature.name})`);
      names.add(command.name);
      commands.push(guildOnly(command));
    }
    for (const sub of feature.staffSubcommands ?? []) {
      if (subNames.has(sub.name)) throw new Error(`Duplicate staff tool "/el ${sub.name}" (in ${feature.name})`);
      subNames.add(sub.name);
      subcommands.push(sub);
    }
    mergeInto(userCommands, feature.userCommands, "user command", feature.name);
    mergeInto(commandHandlers, feature.commandHandlers, "command handler", feature.name);
    mergeInto(actions, feature.actions, "action", feature.name);
    mergeInto(autocomplete, feature.autocomplete, "autocomplete", feature.name);
  }

  if (subcommands.length > MAX_SUBCOMMANDS) {
    throw new Error(`/el has ${subcommands.length} tools; Discord allows ${MAX_SUBCOMMANDS}`);
  }
  if (subcommands.length > 0) {
    commands.push(
      guildOnly({
        name: STAFF_COMMAND,
        // [TH-REVIEW] staff command description.
        description: "เครื่องมือทีมงาน Elemental",
        // Visible only to members with Manage Events: scripts/elemental/setup-guild.ts
        // gives it to Host, Helper, Mentor and Safety, so nobody has to open
        // Server Settings > Integrations (a bot token cannot set command
        // permissions). Visibility is convenience only: every tool checks roles itself.
        default_member_permissions: EL_VISIBLE_PERMISSION.toString(),
        options: subcommands,
      })
    );
  }

  if (userCommands.size > MAX_USER_COMMANDS) {
    throw new Error(`${userCommands.size} user commands; Discord allows ${MAX_USER_COMMANDS}`);
  }
  // No description for a user command. Shown only to staff with Manage Events, like /el;
  // the handler's gate is what actually decides.
  const contextMenus = [...userCommands.keys()].map((name) => ({
    name,
    type: ApplicationCommandType.User as const,
    contexts: [InteractionContextType.Guild],
    default_member_permissions: EL_VISIBLE_PERMISSION.toString(),
  }));

  return { features, commands, contextMenus, commandHandlers, userCommands, actions, autocomplete };
}

let built: Registry | null = null;

/** The registry of the fixed feature list, built once. */
export function registry(): Registry {
  built ??= buildRegistry(FEATURES);
  return built;
}
