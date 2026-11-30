/**
 * เปิดกล่อง on P'Seed's encounter message (20261130160000, ../encounter.ts):
 * opens the presser's own oldest waiting encounter, rolled in the database,
 * and answers privately with the reveal GIF and what the team got. One button
 * for everyone on the message: whoever has nothing waiting is told it is not
 * their turn yet, kindly. Custom id: enc_open (no arguments: the database
 * knows whose encounters wait).
 */
import { MessageFlags } from "discord.js";

import { encounterOpenFrom } from "@/lib/shift-island/encounter";

import { openView } from "../encounter";
import { show } from "../ui";
import type { HandlerSet } from "./types";

export const encounter: HandlerSet = {
  actions: {
    async enc_open(i, ctx) {
      if (!i.isButton()) return;
      // A roll and a picture: answer Discord first (3 seconds), privately.
      await i.deferReply({ flags: MessageFlags.Ephemeral });
      const result = encounterOpenFrom(await ctx.api.call<unknown>("shift_quest_encounter_open", ctx.userId));
      if (!result) throw new Error("shift_quest_encounter_open answered something that is not an encounter");
      await show(i, openView(result));
    },
  },
};
